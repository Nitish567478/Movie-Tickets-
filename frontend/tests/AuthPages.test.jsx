import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../src/context/AuthContext.jsx';
import LoginPage from '../src/pages/LoginPage.jsx';
import RegisterPage from '../src/pages/RegisterPage.jsx';
import * as authApi from '../src/services/authApi.js';

vi.mock('../src/services/authApi.js', () => ({
  loginUser: vi.fn(),
  registerUser: vi.fn(),
  fetchCurrentUser: vi.fn(),
}));

describe('RegisterPage and LoginPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('submits registration credentials and follows the return destination', async () => {
    const user = userEvent.setup();
    authApi.registerUser.mockResolvedValueOnce({
      token: 'registration-token',
      user: { id: 'user-1', name: 'Aarav Kumar', role: 'user' },
    });

    render(
      <MemoryRouter
        initialEntries={[
          { pathname: '/register', state: { from: { pathname: '/bookings' } } },
        ]}
      >
        <AuthProvider>
          <Routes>
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/bookings" element={<div>My bookings</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/full name/i), 'Aarav Kumar');
    await user.type(screen.getByLabelText(/email/i), 'aarav@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'StrongPassword123');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByText('My bookings')).toBeInTheDocument();
    expect(authApi.registerUser).toHaveBeenCalledWith({
      name: 'Aarav Kumar',
      email: 'aarav@example.com',
      password: 'StrongPassword123',
    });
  });

  it('submits login credentials and follows the return destination', async () => {
    const user = userEvent.setup();
    authApi.loginUser.mockResolvedValueOnce({
      token: 'login-token',
      user: { id: 'user-1', name: 'Aarav Kumar', role: 'user' },
    });

    render(
      <MemoryRouter
        initialEntries={[
          { pathname: '/login', state: { from: { pathname: '/bookings' } } },
        ]}
      >
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/bookings" element={<div>My bookings</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/email/i), 'aarav@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'StrongPassword123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText('My bookings')).toBeInTheDocument();
    expect(authApi.loginUser).toHaveBeenCalledWith({
      email: 'aarav@example.com',
      password: 'StrongPassword123',
    });
  });

  it('shows client-side validation errors on RegisterPage for invalid inputs', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/register']}>
        <AuthProvider>
          <RegisterPage />
        </AuthProvider>
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/full name/i), 'Aarav');
    await user.type(screen.getByLabelText(/email/i), 'bad-email');
    await user.type(screen.getByLabelText(/^password$/i), 'short');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(/valid email|8 characters/i);
    expect(authApi.registerUser).not.toHaveBeenCalled();
  });

  it('displays server error on RegisterPage when email already exists', async () => {
    const user = userEvent.setup();
    authApi.registerUser.mockRejectedValueOnce(
      new Error('Email is already registered')
    );

    render(
      <MemoryRouter initialEntries={['/register']}>
        <AuthProvider>
          <RegisterPage />
        </AuthProvider>
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/full name/i), 'Aarav Kumar');
    await user.type(screen.getByLabelText(/email/i), 'aarav@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'StrongPassword123');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        /email is already registered/i
      );
    });
  });

  it('displays invalid-credentials error on LoginPage and disables submit while pending', async () => {
    const user = userEvent.setup();
    let rejectLogin;
    authApi.loginUser.mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          rejectLogin = reject;
        })
    );

    render(
      <MemoryRouter initialEntries={['/login']}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/" element={<div>Events Home</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/email/i), 'aarav@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'WrongPassword');

    const submitButton = screen.getByRole('button', { name: /sign in/i });
    await user.click(submitButton);

    expect(submitButton).toBeDisabled();

    rejectLogin(new Error('Invalid email or password'));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        /invalid email or password/i
      );
    });
    expect(submitButton).not.toBeDisabled();
  });

  it('toggles password visibility via eye icon on both LoginPage and RegisterPage', async () => {
    const user = userEvent.setup();
    const { unmount } = render(
      <MemoryRouter initialEntries={['/login']}>
        <AuthProvider>
          <LoginPage />
        </AuthProvider>
      </MemoryRouter>
    );

    const loginPwd = screen.getByLabelText(/^password$/i);
    expect(loginPwd).toHaveAttribute('type', 'password');
    const toggleLogin = screen.getByRole('button', { name: /show password/i });
    await user.click(toggleLogin);
    expect(loginPwd).toHaveAttribute('type', 'text');
    await user.click(screen.getByRole('button', { name: /hide password/i }));
    expect(loginPwd).toHaveAttribute('type', 'password');
    unmount();

    render(
      <MemoryRouter initialEntries={['/register']}>
        <AuthProvider>
          <RegisterPage />
        </AuthProvider>
      </MemoryRouter>
    );

    const regPwd = screen.getByLabelText(/^password$/i);
    expect(regPwd).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: /show password/i }));
    expect(regPwd).toHaveAttribute('type', 'text');
  });

  it('lets keyboard users toggle password visibility', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/login']}>
        <AuthProvider>
          <LoginPage />
        </AuthProvider>
      </MemoryRouter>
    );

    await user.tab();
    await user.tab();
    await user.tab();
    await user.tab();
    expect(screen.getByRole('button', { name: /show password/i })).toHaveFocus();

    await user.keyboard('{Enter}');
    expect(screen.getByLabelText(/^password$/i)).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: /hide password/i })).toHaveFocus();
  });

  it('redirects already authenticated users and admins away from /login and /register until logged out', async () => {
    window.localStorage.setItem('stagepass_token', 'user-token');
    window.localStorage.setItem(
      'stagepass_user',
      JSON.stringify({ id: 'u1', name: 'Normal User', email: 'u@b.com', role: 'user' })
    );
    authApi.fetchCurrentUser.mockResolvedValueOnce({
      id: 'u1',
      name: 'Normal User',
      email: 'u@b.com',
      role: 'user',
    });

    const { unmount } = render(
      <MemoryRouter initialEntries={['/login']}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/" element={<div>Events Home</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText('Events Home')).toBeInTheDocument();
    unmount();

    window.localStorage.setItem('stagepass_token', 'admin-token');
    window.localStorage.setItem(
      'stagepass_user',
      JSON.stringify({ id: 'a1', name: 'Admin', email: 'a@b.com', role: 'admin' })
    );
    authApi.fetchCurrentUser.mockResolvedValueOnce({
      id: 'a1',
      name: 'Admin',
      email: 'a@b.com',
      role: 'admin',
    });

    const { unmount: unmountAdmin } = render(
      <MemoryRouter initialEntries={['/register']}>
        <AuthProvider>
          <Routes>
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/admin" element={<div>Admin Area</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText('Admin Area')).toBeInTheDocument();
    unmountAdmin();

    // After logout (localStorage cleared), /login is accessible again
    window.localStorage.clear();
    render(
      <MemoryRouter initialEntries={['/login']}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/" element={<div>Events Home</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByRole('heading', { name: /sign in to stagepass/i })).toBeInTheDocument();
  });
});
