import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2, KeyRound, AlertCircle, CheckCircle2 } from 'lucide-react';
import { AuthShell } from '../../components/auth/AuthShell';
import { FieldLabel } from '../../components/ui';
import { authService, validatePassword } from '../../lib/dataService';
import { useToast } from '../../contexts/ToastContext';

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const token = params.get('token') || '';

  const [password, setPassword] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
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
      await authService.resetPasswordWithToken({ token, newPassword: password });
      setDone(true);
      toast.success('Password updated! You can now sign in.');
      setTimeout(() => navigate('/login', { replace: true }), 1400);
    } catch (err) {
      setError(err.message || 'Could not reset password.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Set a new password"
      subtitle="Choose a strong password you’ll remember."
      footer={
        <Link to="/login" className="font-bold text-accent hover:underline">
          Back to Sign in
        </Link>
      }
    >
      {done ? (
        <div className="p-4 rounded-control bg-success-soft text-success flex items-start gap-2.5 text-sm">
          <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
          <p className="text-ink">Your password has been updated! Redirecting you to sign in…</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {error && (
            <div role="alert" className="flex items-start gap-2 p-3 rounded-control bg-danger-soft text-danger text-sm">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          <div>
            <FieldLabel htmlFor="reset-pw">New password</FieldLabel>
            <input
              id="reset-pw"
              type="password"
              className="dn-input"
              placeholder="At least 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          <div>
            <FieldLabel htmlFor="reset-confirm">Confirm new password</FieldLabel>
            <input
              id="reset-confirm"
              type="password"
              className="dn-input"
              placeholder="Re-enter your new password"
              value={confirmPw}
              onChange={(e) => setConfirmPw(e.target.value)}
              required
            />
          </div>
          <button type="submit" disabled={busy} className="dn-btn-primary w-full">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
            Update password
          </button>
        </form>
      )}
    </AuthShell>
  );
}
