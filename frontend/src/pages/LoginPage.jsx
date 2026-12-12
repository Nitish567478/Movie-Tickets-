import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import ErrorMessage from '../components/ErrorMessage.jsx';
import AuthLayout from '../components/auth/AuthLayout.jsx';
import PasswordField from '../components/auth/PasswordField.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function LoginPage() {
  const { login, isAuthenticated, isAdmin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath = location.state?.from?.pathname;
  const returnTo = fromPath || (isAdmin ? '/admin' : '/');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (isAuthenticated) {
    return <Navigate to={returnTo} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!email.trim() || !password) {
      setError('Email and password are required.');
      return;
    }

    setSubmitting(true);
    try {
      const loggedUser = await login({ email: email.trim(), password });
      const destination =
        fromPath || (loggedUser?.role === 'admin' ? '/admin' : '/');
      navigate(destination, { replace: true });
    } catch (err) {
      setError(err.message || 'Invalid email or password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout>
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-300">
          Welcome back
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white">
          Sign in to StagePass
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-300">
          Your next unforgettable experience is waiting.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-8 space-y-5" noValidate>
        <div>
          <label
            htmlFor="login-email"
            className="block text-sm font-medium text-slate-200"
          >
            Email address
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="mt-2 w-full rounded-xl border border-white/15 bg-slate-950/35 px-4 py-3 text-sm text-white outline-none transition duration-200 placeholder:text-slate-400 focus:border-violet-400 focus:ring-4 focus:ring-violet-500/20"
          />
        </div>

        <PasswordField
          id="login-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
        />

        <ErrorMessage message={error} />

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-xl bg-violet-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-950/30 transition duration-200 hover:-translate-y-0.5 hover:bg-violet-500 hover:shadow-violet-950/50 focus:outline-2 focus:outline-offset-2 focus:outline-violet-300 motion-reduce:transform-none disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? 'Signing in...' : 'Sign in'}
        </button>
      </form>

      <p className="mt-7 border-t border-white/10 pt-6 text-center text-sm text-slate-300">
        New to StagePass?{' '}
        <Link
          to="/register"
          state={{ from: location.state?.from }}
          className="font-semibold text-violet-300 transition-colors hover:text-white focus:outline-2 focus:outline-offset-2 focus:outline-violet-300"
        >
          Sign up
        </Link>
      </p>
    </AuthLayout>
  );
}
