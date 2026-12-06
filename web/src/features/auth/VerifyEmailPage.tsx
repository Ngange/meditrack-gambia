import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { resendCode, verifyEmail } from '../../api/auth';
import { errorMessage } from '../../api/client';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { useAuth } from '../../hooks/useAuth';
import { AuthLayout } from './AuthLayout';

type State = { email?: string; password?: string; emailSent?: boolean } | null;

const COOLDOWN = 60;

// Step two of registering: type the 6-digit code that was emailed. On success the person is signed in with the
// password they just chose (kept only in memory on this page, never saved).
export function VerifyEmailPage() {
  const { signIn } = useAuth();
  const state = useLocation().state as State;
  const email = state?.email;
  const password = state?.password;

  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [note, setNote] = useState(state?.emailSent === false ? 'We could not send the email. Tap "Send a new code".' : '');
  const [loading, setLoading] = useState(false);
  const [wait, setWait] = useState(state?.emailSent === false ? 0 : COOLDOWN);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  // Opened directly, or the page was reloaded: there is no email to check.
  if (!email) return <Navigate to="/login" replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!/^\d{6}$/.test(code.replace(/\s/g, ''))) return setError('Enter the 6 digits from the email.');
    setLoading(true);
    try {
      await verifyEmail(email!, code.replace(/\s/g, ''));
      if (password) await signIn(email!, password);
      else setNote('Email verified. You can log in now.');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  async function resend() {
    setError('');
    setNote('');
    try {
      await resendCode(email!);
      setNote(`A new code was sent to ${email}.`);
      setWait(COOLDOWN);
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <AuthLayout
      heading="One More Step"
      tagline="We email a code to make sure the address is yours. It keeps your health records yours alone."
      title="Check your email"
      subtitle={`We sent a 6-digit code to ${email}. It works for 10 minutes. Look in spam if you do not see it.`}
      onSubmit={submit}
      form={
        <>
          <Input label="Code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} value={code}
            onChange={(e) => setCode(e.target.value)} />
          {error && <p style={{ color: 'var(--color-error)', fontSize: 14 }}>⚠ {error}</p>}
          {note && <p style={{ color: 'var(--color-text-secondary)', fontSize: 14 }}>{note}</p>}
          <Button type="submit" loading={loading}>Verify and continue</Button>
          <p style={{ textAlign: 'center', marginTop: 16, color: 'var(--color-text-secondary)' }}>
            Did not get it?{' '}
            <button type="button" onClick={resend} disabled={wait > 0}
              style={{ background: 'none', border: 0, padding: 0, font: 'inherit', cursor: wait > 0 ? 'default' : 'pointer', color: wait > 0 ? 'var(--color-text-secondary)' : 'var(--color-primary)', textDecoration: wait > 0 ? 'none' : 'underline' }}>
              {wait > 0 ? `Send a new code in ${wait}s` : 'Send a new code'}
            </button>
          </p>
          <p style={{ textAlign: 'center', marginTop: 4, color: 'var(--color-text-secondary)' }}>
            <Link to="/register" style={{ color: 'var(--color-primary)' }}>Wrong email? Register again</Link>
          </p>
        </>
      }
    />
  );
}
