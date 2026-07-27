import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router';
import Home from '../routes/home';
import { getDoc } from 'firebase/firestore';

// Mock Firebase
jest.mock('firebase/firestore');
jest.mock('../firebase', () => ({
  db: {}
}));

// Mock useAuth
const mockUser = { uid: 'test-uid-123', email: 'test@example.com' };
jest.mock('../authContext', () => ({
  useAuth: () => ({ user: mockUser })
}));

// Mock ProtecteRoute
jest.mock('../protectedRoute', () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>
}));

// Mock useNavigte
const mockNavigate = jest.fn();
jest.mock('react-router', () => ({
  ...jest.requireActual('react-router'),
  useNavigate: () => mockNavigate,
}));

describe('Home Page: Campaign Creation', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (getDoc as jest.Mock).mockResolvedValue({
      exists: () => true,
      data: () => ({ username: 'TestPlayer' })
    });
  });

  test('loads and displays username from Firestore', async () => {
    render(
      <BrowserRouter>
        <Home />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Welcome, TestPlayer/i)).toBeInTheDocument();
    });
  });

  test('renders page title and welcome message', async () => {
    render(
      <BrowserRouter>
        <Home />
      </BrowserRouter>
    );

    expect(screen.getByText('CAMEL UP')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText(/Welcome, TestPlayer/i)).toBeInTheDocument();
    });
  });

  test('renders Create Race Room button', () => {
    render(
      <BrowserRouter>
        <Home />
      </BrowserRouter>
    );

    expect(screen.getByRole('button', { name: /Create Race Room/i })).toBeInTheDocument();
  });

  test('creates new room and navigates to lobby with room code', async () => {
    (getDoc as jest.Mock).mockResolvedValue({
      exists: () => true,
      data: () => ({ username: 'TestPlayer' })
    });

    render(
      <BrowserRouter>
        <Home />
      </BrowserRouter>
    );

    // Wait for username to load
    await waitFor(() => {
      expect(screen.getByText(/Welcome, TestPlayer/i)).toBeInTheDocument();
    });

    const createButton = screen.getByRole('button', { name: /Create Race Room/i });
    fireEvent.click(createButton);

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalled();
      const callArg = mockNavigate.mock.calls[0][0];
      expect(callArg).toMatch(/^\/lobby\/[a-z0-9]{6}\?username=TestPlayer$/);
    });
  });

  test('creates bot game and navigates to game page', async () => {
    (getDoc as jest.Mock).mockResolvedValue({
      exists: () => true,
      data: () => ({ username: 'TestPlayer' })
    });

    render(
      <BrowserRouter>
        <Home />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Welcome, TestPlayer/i)).toBeInTheDocument();
    });

    const botButton = screen.getByRole('button', { name: /Play vs Bots \(Solo\)/i });
    fireEvent.click(botButton);

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalled();
      const callArg = mockNavigate.mock.calls[0][0];
      expect(callArg).toMatch(/^\/game\/[a-z0-9]{6}\?mode=bots$/);
    });
  });

  test('displays error when username not loaded', async () => {
    (getDoc as jest.Mock).mockResolvedValue({
      exists: () => false
    });

    render(
      <BrowserRouter>
        <Home />
      </BrowserRouter>
    );


    await waitFor(() => {
      expect(screen.getByText('CAMEL UP')).toBeInTheDocument();
    });

    const createButton = screen.getByRole('button', { name: /Create Race Room/i });
    fireEvent.click(createButton);

    // Check if error state was set (buttons remain disabled and no navigation happened)
    expect(mockNavigate).not.toHaveBeenCalled();
  });
});

describe('Home Page: Campaign Card', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (getDoc as jest.Mock).mockResolvedValue({
      exists: () => true,
      data: () => ({ username: 'TestPlayer' })
    });
  });

  test('renders room code input field', () => {
    render(
      <BrowserRouter>
        <Home />
      </BrowserRouter>
    );

    expect(screen.getByPlaceholderText('Enter Room Code')).toBeInTheDocument();
  });

  test('updates room code input to uppercase', async () => {
    render(
      <BrowserRouter>
        <Home />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Welcome, TestPlayer/i)).toBeInTheDocument();
    });

    const roomInput = screen.getByPlaceholderText('Enter Room Code') as HTMLInputElement;
    fireEvent.change(roomInput, { target: { value: 'abc123' } });

    expect(roomInput.value).toBe('ABC123');
  });

  test('joins room with valid room code', async () => {
    (getDoc as jest.Mock).mockResolvedValue({
      exists: () => true,
      data: () => ({ username: 'TestPlayer' })
    });

    render(
      <BrowserRouter>
        <Home />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Welcome, TestPlayer/i)).toBeInTheDocument();
    });

    const roomInput = screen.getByPlaceholderText('Enter Room Code');
    const joinButton = screen.getByRole('button', { name: /Enter Race Room/i });

    fireEvent.change(roomInput, { target: { value: 'XYZ789' } });
    fireEvent.click(joinButton);

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/lobby/xyz789?username=TestPlayer');
    });
  });

  test('shows error when joining without room code', async () => {
    (getDoc as jest.Mock).mockResolvedValue({
      exists: () => true,
      data: () => ({ username: 'TestPlayer' })
    });

    render(
      <BrowserRouter>
        <Home />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Welcome, TestPlayer/i)).toBeInTheDocument();
    });

    const joinButton = screen.getByRole('button', { name: /Enter Race Room/i });
    fireEvent.click(joinButton);

    // Check that navigation was not called (error prevents navigation)
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  test('room code input has max length of 6', () => {
    render(
      <BrowserRouter>
        <Home />
      </BrowserRouter>
    );

    const roomInput = screen.getByPlaceholderText('Enter Room Code') as HTMLInputElement;
    expect(roomInput.maxLength).toBe(6);
  });

  test('buttons are disabled when username is not loaded', () => {
    (getDoc as jest.Mock).mockResolvedValue({
      exists: () => false
    });

    render(
      <BrowserRouter>
        <Home />
      </BrowserRouter>
    );

    const createButton = screen.getByRole('button', { name: /Create Race Room/i }) as HTMLButtonElement;
    const botButton = screen.getByRole('button', { name: /Play vs Bots \(Solo\)/i }) as HTMLButtonElement;
    const joinButton = screen.getByRole('button', { name: /Enter Race Room/i }) as HTMLButtonElement;

    expect(createButton.disabled).toBe(true);
    expect(botButton.disabled).toBe(true);
    expect(joinButton.disabled).toBe(true);
  });
});
