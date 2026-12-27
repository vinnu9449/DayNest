import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Eye, EyeOff, Loader2, LogIn, AlertCircle } from 'lucide-react';
import { AuthShell } from '../../components/auth/AuthShell';
import { FieldLabel } from '../../components/ui';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { isGoogleAuthEnabled } from '../../lib/supabase';
import { validateEmail } from '../../lib/dataService';

export function LoginPage() {
  const { login, loginWithGoogle } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from?.pathname || '/';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!validateEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }
    setBusy(true);
    try {
      await login({ email, password, rememberMe });
      toast.success('Welcome back to DayNest!');
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err.message || 'Unable to sign in. Please check your details.');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setError('');
    try {
      await loginWithGoogle();
    } catch (err) {
      setError(err.message || 'Google sign-in failed.');
    }
  };

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to open your private DayNest planner."
      footer={
        <>
          New to DayNest?{' '}
          <Link to="/register" className="font-bold text-accent hover:underline">
            Create a free account
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error && (
          <div role="alert" className="flex items-start gap-2 p-3 rounded-control bg-danger-soft text-danger text-sm">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div>
          <FieldLabel htmlFor="login-email">Email address</FieldLabel>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            className="dn-input"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="login-password" className="text-xs font-semibold text-ink-secondary">
              Password
            </label>
            <Link to="/forgot-password" className="text-xs font-semibold text-accent hover:underline">
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input
              id="login-password"
              type={showPw ? 'text' : 'password'}
              autoComplete="current-password"
              className="dn-input pr-11"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button
              type="button"
              onClick={() => setShowPw((s) => !s)}
              aria-label={showPw ? 'Hide password' : 'Show password'}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-ink-muted hover:text-ink"
            >
              {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm text-ink-secondary cursor-pointer select-none">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            className="h-4 w-4 rounded accent-[var(--accent)]"
          />
          Remember me on this device
        </label>

        <button type="submit" disabled={busy} className="dn-btn-primary w-full">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
          Sign in
        </button>

        {isGoogleAuthEnabled && (
          <>
            <div className="relative py-1">
              <div className="border-t border-line" />
              <span className="absolute left-1/2 -translate-x-1/2 -top-2 bg-surface px-2.5 text-[11px] font-medium text-ink-muted">
                or
              </span>
            </div>
            <button type="button" onClick={handleGoogle} className="dn-btn-secondary w-full">
              Continue with Google
            </button>
          </>
        )}
      </form>
    </AuthShell>
  );
}
