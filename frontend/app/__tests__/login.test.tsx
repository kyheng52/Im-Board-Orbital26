import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router';
import Login from '../routes/login';
import { signInWithEmailAndPassword, signInWithPopup } from 'firebase/auth';
import { getDoc } from 'firebase/firestore';

// Mock Firebase
jest.mock('firebase/auth');
jest.mock('firebase/firestore');
jest.mock('../firebase', () => ({
  auth: {},
  googleProvider: {},
  db: {}
}));

// Mock useNavigate
const mockNavigate = jest.fn();
jest.mock('react-router', () => ({
  ...jest.requireActual('react-router'),
  useNavigate: () => mockNavigate,
}));

describe('Login Page', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('renders login form with email and password inputs', () => {
    render(
      <BrowserRouter>
        <Login />
      </BrowserRouter>
    );

    expect(screen.getByPlaceholderText('Email')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Password')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Login$/i })).toBeInTheDocument();
  });

  test('displays Camel Up title', () => {
    render(
      <BrowserRouter>
        <Login />
      </BrowserRouter>
    );

    expect(screen.getByText('Camel Up')).toBeInTheDocument();
  });

  test('updates email input when user types', () => {
    render(
      <BrowserRouter>
        <Login />
      </BrowserRouter>
    );

    const emailInput = screen.getByPlaceholderText('Email') as HTMLInputElement;
    fireEvent.change(emailInput, { target: { value: 'test@example.com' } });

    expect(emailInput.value).toBe('test@example.com');
  });

  test('updates password input when user types', () => {
    render(
      <BrowserRouter>
        <Login />
      </BrowserRouter>
    );

    const passwordInput = screen.getByPlaceholderText('Password') as HTMLInputElement;
    fireEvent.change(passwordInput, { target: { value: 'password123' } });

    expect(passwordInput.value).toBe('password123');
  });

  test('successful email login redirects to home when username exists', async () => {
    const mockUserCredential = {
      user: { uid: 'test-uid-123' }
    };

    (signInWithEmailAndPassword as jest.Mock).mockResolvedValue(mockUserCredential);
    (getDoc as jest.Mock).mockResolvedValue({
      exists: () => true,
      data: () => ({ username: 'TestUser' })
    });

    render(
      <BrowserRouter>
        <Login />
      </BrowserRouter>
    );

    const emailInput = screen.getByPlaceholderText('Email');
    const passwordInput = screen.getByPlaceholderText('Password');
    const loginButton = screen.getByRole('button', { name: /^Login$/i });

    fireEvent.change(emailInput, { target: { value: 'test@example.com' } });
    fireEvent.change(passwordInput, { target: { value: 'password123' } });
    fireEvent.click(loginButton);

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/');
    });
  });

  test('successful email login redirects to setup-username when username does not exist', async () => {
    const mockUserCredential = {
      user: { uid: 'test-uid-456' }
    };

    (signInWithEmailAndPassword as jest.Mock).mockResolvedValue(mockUserCredential);
    (getDoc as jest.Mock).mockResolvedValue({
      exists: () => false
    });

    render(
      <BrowserRouter>
        <Login />
      </BrowserRouter>
    );

    const emailInput = screen.getByPlaceholderText('Email');
    const passwordInput = screen.getByPlaceholderText('Password');
    const loginButton = screen.getByRole('button', { name: /^Login$/i });

    fireEvent.change(emailInput, { target: { value: 'new@example.com' } });
    fireEvent.change(passwordInput, { target: { value: 'password123' } });
    fireEvent.click(loginButton);

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/setup-username');
    });
  });

  test('displays error message on failed login', async () => {
    (signInWithEmailAndPassword as jest.Mock).mockRejectedValue({
      message: 'Invalid email or password'
    });

    render(
      <BrowserRouter>
        <Login />
      </BrowserRouter>
    );

    const emailInput = screen.getByPlaceholderText('Email');
    const passwordInput = screen.getByPlaceholderText('Password');
    const loginButton = screen.getByRole('button', { name: /^Login$/i });

    fireEvent.change(emailInput, { target: { value: 'wrong@example.com' } });
    fireEvent.change(passwordInput, { target: { value: 'wrongpass' } });
    fireEvent.click(loginButton);

    await waitFor(() => {
      expect(screen.getByText('Invalid email or password')).toBeInTheDocument();
    });
  });

  test('disables inputs and button during loading', async () => {
    (signInWithEmailAndPassword as jest.Mock).mockImplementation(
      () => new Promise(resolve => setTimeout(resolve, 1000))
    );

    render(
      <BrowserRouter>
        <Login />
      </BrowserRouter>
    );

    const emailInput = screen.getByPlaceholderText('Email') as HTMLInputElement;
    const passwordInput = screen.getByPlaceholderText('Password') as HTMLInputElement;
    const loginButton = screen.getByRole('button', { name: /^Login$/i }) as HTMLButtonElement;

    fireEvent.change(emailInput, { target: { value: 'test@example.com' } });
    fireEvent.change(passwordInput, { target: { value: 'password123' } });
    fireEvent.click(loginButton);

    expect(emailInput.disabled).toBe(true);
    expect(passwordInput.disabled).toBe(true);
    expect(loginButton.disabled).toBe(true);
    expect(screen.getAllByText('Loading...').length).toBeGreaterThan(0);
  });

  test('renders Google login button', () => {
    render(
      <BrowserRouter>
        <Login />
      </BrowserRouter>
    );

    expect(screen.getByRole('button', { name: /Login with Google/i })).toBeInTheDocument();
  });

  test('successful Google login redirects appropriately', async () => {
    const mockUserCredential = {
      user: { uid: 'google-uid-123' }
    };

    (signInWithPopup as jest.Mock).mockResolvedValue(mockUserCredential);
    (getDoc as jest.Mock).mockResolvedValue({
      exists: () => true
    });

    render(
      <BrowserRouter>
        <Login />
      </BrowserRouter>
    );

    const googleButton = screen.getByRole('button', { name: /Login with Google/i });
    fireEvent.click(googleButton);

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/');
    });
  });

  test('renders signup link', () => {
    render(
      <BrowserRouter>
        <Login />
      </BrowserRouter>
    );

    const signupLink = screen.getByText(/Sign up here/i);
    expect(signupLink).toBeInTheDocument();
  });
});
