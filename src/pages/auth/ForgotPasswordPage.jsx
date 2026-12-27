import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Mail, AlertCircle, CheckCircle2, ArrowRight } from 'lucide-react';
import { AuthShell } from '../../components/auth/AuthShell';
import { FieldLabel } from '../../components/ui';
import { authService, validateEmail } from '../../lib/dataService';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!validateEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    setBusy(true);
    try {
      const res = await authService.sendPasswordReset(email);
      setResult(res);
    } catch (err) {
      setError(err.message || 'Could not send reset link.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Forgot your password?"
      subtitle="Enter your email and we’ll help you get back in."
      footer={
        <Link to="/login" className="font-bold text-accent hover:underline">
          Back to Sign in
        </Link>
      }
    >
      {result ? (
        <div className="space-y-4">
          <div className="p-4 rounded-control bg-success-soft text-success flex items-start gap-2.5 text-sm">
            <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
            <p className="text-ink leading-relaxed">{result.message}</p>
          </div>
          {result.previewResetToken && (
            <Link
              to={`/reset-password?token=${encodeURIComponent(result.previewResetToken)}`}
              className="dn-btn-primary w-full"
            >
              Open preview reset link
              <ArrowRight className="h-4 w-4" />
            </Link>
          )}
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
            <FieldLabel htmlFor="forgot-email">Email address</FieldLabel>
            <input
              id="forgot-email"
              type="email"
              className="dn-input"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <button type="submit" disabled={busy} className="dn-btn-primary w-full">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
            Send reset instructions
          </button>
        </form>
      )}
    </AuthShell>
  );
}
