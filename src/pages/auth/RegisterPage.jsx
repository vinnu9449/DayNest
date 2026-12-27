import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Loader2, UserPlus, AlertCircle, CheckCircle2 } from 'lucide-react';
import { AuthShell } from '../../components/auth/AuthShell';
import { FieldLabel } from '../../components/ui';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { validateEmail, validatePassword } from '../../lib/dataService';
import { isGoogleAuthEnabled } from '../../lib/supabase';

export function RegisterPage() {
  const { register, loginWithGoogle } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [verificationMsg, setVerificationMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!displayName.trim()) {
      setError('Please enter your display name.');
      return;
    }
    if (!validateEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    const pwErr = validatePassword(password);
    if (pwErr) {
      setError(pwErr);
      return;
    }
    if (password !== confirmPw) {
      setError('Passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      const result = await register({ email, password, displayName: displayName.trim() });
      if (result.needsEmailVerification) {
        setVerificationMsg(result.message);
        toast.success('Check your inbox to verify your email!');
      } else {
        toast.success('Welcome to DayNest! Your private space is ready.');
        navigate('/', { replace: true });
      }
    } catch (err) {
      setError(err.message || 'Could not create your account.');
    } finally {
      setBusy(false);
    }
  };

  if (verificationMsg) {
    return (
      <AuthShell
        title="Verify your email"
        subtitle="Almost there — just one quick click in your inbox."
        footer={
          <Link to="/login" className="font-bold text-accent hover:underline">
            Back to Sign in
          </Link>
        }
      >
        <div className="p-4 rounded-control bg-success-soft text-success flex items-start gap-3 text-sm leading-relaxed">
          <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
          <p className="text-ink">{verificationMsg}</p>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Create your nest"
      subtitle="A free, private planner made just for you."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-bold text-accent hover:underline">
            Sign in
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
          <FieldLabel htmlFor="reg-name">Display name</FieldLabel>
          <input
            id="reg-name"
            type="text"
            autoComplete="name"
            className="dn-input"
            placeholder="e.g. Maya"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            required
          />
        </div>

        <div>
          <FieldLabel htmlFor="reg-email">Email address</FieldLabel>
          <input
            id="reg-email"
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
          <FieldLabel htmlFor="reg-password">Password</FieldLabel>
          <div className="relative">
            <input
              id="reg-password"
              type={showPw ? 'text' : 'password'}
              autoComplete="new-password"
              className="dn-input pr-11"
              placeholder="At least 6 characters"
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

        <div>
          <FieldLabel htmlFor="reg-confirm">Confirm password</FieldLabel>
          <input
            id="reg-confirm"
            type={showPw ? 'text' : 'password'}
            autoComplete="new-password"
            className="dn-input"
            placeholder="Re-enter your password"
            value={confirmPw}
            onChange={(e) => setConfirmPw(e.target.value)}
            required
          />
        </div>

        <button type="submit" disabled={busy} className="dn-btn-primary w-full">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
          Create account
        </button>

        {isGoogleAuthEnabled && (
          <>
            <div className="relative py-1">
              <div className="border-t border-line" />
              <span className="absolute left-1/2 -translate-x-1/2 -top-2 bg-surface px-2.5 text-[11px] font-medium text-ink-muted">
                or
              </span>
            </div>
            <button type="button" onClick={() => loginWithGoogle()} className="dn-btn-secondary w-full">
              Sign up with Google
            </button>
          </>
        )}
      </form>
    </AuthShell>
  );
}
