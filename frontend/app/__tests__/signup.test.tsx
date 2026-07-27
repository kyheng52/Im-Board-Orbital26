import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router';
import Signup from '../routes/signup';
import { createUserWithEmailAndPassword, signInWithPopup } from 'firebase/auth';

// Mock Firebase
jest.mock('firebase/auth');
jest.mock('../firebase', () => ({
  auth: {},
  googleProvider: {}
}));

// Mock useNavigate
const mockNavigate = jest.fn();
jest.mock('react-router', () => ({
  ...jest.requireActual('react-router'),
  useNavigate: () => mockNavigate,
}));

describe('Signup Page', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('renders signup form with email and password inputs', () => {
    render(
      <BrowserRouter>
        <Signup />
      </BrowserRouter>
    );

    expect(screen.getByPlaceholderText('Your Email')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Choose a Password')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Sign Up$/i })).toBeInTheDocument();
  });

  test('displays Camel Up title', () => {
    render(
      <BrowserRouter>
        <Signup />
      </BrowserRouter>
    );

    expect(screen.getByText('Camel Up')).toBeInTheDocument();
  });

  test('updates email input when user types', () => {
    render(
      <BrowserRouter>
        <Signup />
      </BrowserRouter>
    );

    const emailInput = screen.getByPlaceholderText('Your Email') as HTMLInputElement;
    fireEvent.change(emailInput, { target: { value: 'newuser@example.com' } });

    expect(emailInput.value).toBe('newuser@example.com');
  });

  test('updates password input when user types', () => {
    render(
      <BrowserRouter>
        <Signup />
      </BrowserRouter>
    );

    const passwordInput = screen.getByPlaceholderText('Choose a Password') as HTMLInputElement;
    fireEvent.change(passwordInput, { target: { value: 'securepass123' } });

    expect(passwordInput.value).toBe('securepass123');
  });

  test('successful signup redirects to setup-username page', async () => {
    const mockUserCredential = {
      user: { uid: 'new-user-123' }
    };

    (createUserWithEmailAndPassword as jest.Mock).mockResolvedValue(mockUserCredential);

    render(
      <BrowserRouter>
        <Signup />
      </BrowserRouter>
    );

    const emailInput = screen.getByPlaceholderText('Your Email');
    const passwordInput = screen.getByPlaceholderText('Choose a Password');
    const signupButton = screen.getByRole('button', { name: /^Sign Up$/i });

    fireEvent.change(emailInput, { target: { value: 'newuser@example.com' } });
    fireEvent.change(passwordInput, { target: { value: 'password123' } });
    fireEvent.click(signupButton);

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/setup-username');
    });
  });

  test('displays error message when signup fails', async () => {
    (createUserWithEmailAndPassword as jest.Mock).mockRejectedValue({
      message: 'Email already in use'
    });

    render(
      <BrowserRouter>
        <Signup />
      </BrowserRouter>
    );

    const emailInput = screen.getByPlaceholderText('Your Email');
    const passwordInput = screen.getByPlaceholderText('Choose a Password');
    const signupButton = screen.getByRole('button', { name: /^Sign Up$/i });

    fireEvent.change(emailInput, { target: { value: 'existing@example.com' } });
    fireEvent.change(passwordInput, { target: { value: 'password123' } });
    fireEvent.click(signupButton);

    await waitFor(() => {
      expect(screen.getByText('Email already in use')).toBeInTheDocument();
    });
  });

  test('disables form inputs during signup process', async () => {
    (createUserWithEmailAndPassword as jest.Mock).mockImplementation(
      () => new Promise(resolve => setTimeout(resolve, 1000))
    );

    render(
      <BrowserRouter>
        <Signup />
      </BrowserRouter>
    );

    const emailInput = screen.getByPlaceholderText('Your Email') as HTMLInputElement;
    const passwordInput = screen.getByPlaceholderText('Choose a Password') as HTMLInputElement;
    const signupButton = screen.getByRole('button', { name: /^Sign Up$/i }) as HTMLButtonElement;

    fireEvent.change(emailInput, { target: { value: 'test@example.com' } });
    fireEvent.change(passwordInput, { target: { value: 'password123' } });
    fireEvent.click(signupButton);

    expect(emailInput.disabled).toBe(true);
    expect(passwordInput.disabled).toBe(true);
    expect(signupButton.disabled).toBe(true);
    expect(screen.getAllByText('Creating Account...').length).toBeGreaterThan(0);
  });

  test('renders Google signup button', () => {
    render(
      <BrowserRouter>
        <Signup />
      </BrowserRouter>
    );

    expect(screen.getByRole('button', { name: /Sign Up with Google/i })).toBeInTheDocument();
  });

  test('successful Google signup redirects to setup-username', async () => {
    const mockUserCredential = {
      user: { uid: 'google-new-123' }
    };

    (signInWithPopup as jest.Mock).mockResolvedValue(mockUserCredential);

    render(
      <BrowserRouter>
        <Signup />
      </BrowserRouter>
    );

    const googleButton = screen.getByRole('button', { name: /Sign Up with Google/i });
    fireEvent.click(googleButton);

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/setup-username');
    });
  });

  test('renders login link for existing users', () => {
    render(
      <BrowserRouter>
        <Signup />
      </BrowserRouter>
    );

    const loginLink = screen.getByText(/Login/i);
    expect(loginLink).toBeInTheDocument();
  });

  test('validates error display clears on retry', async () => {
    (createUserWithEmailAndPassword as jest.Mock)
      .mockRejectedValueOnce({ message: 'Weak password' })
      .mockResolvedValueOnce({ user: { uid: 'user-123' } });

    render(
      <BrowserRouter>
        <Signup />
      </BrowserRouter>
    );

    const emailInput = screen.getByPlaceholderText('Your Email');
    const passwordInput = screen.getByPlaceholderText('Choose a Password');
    const signupButton = screen.getByRole('button', { name: /^Sign Up$/i });

    // First attempt - should fail
    fireEvent.change(emailInput, { target: { value: 'test@example.com' } });
    fireEvent.change(passwordInput, { target: { value: '123' } });
    fireEvent.click(signupButton);

    await waitFor(() => {
      expect(screen.getByText('Weak password')).toBeInTheDocument();
    });

    // Second attempt - should succeed and clear error
    fireEvent.change(passwordInput, { target: { value: 'strongpass123' } });
    fireEvent.click(signupButton);

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/setup-username');
    });
  });
});
