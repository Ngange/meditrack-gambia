import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { forgotPassword, resetPassword } from '../../api/auth';
import { errorMessage } from '../../api/client';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { AuthLayout } from './AuthLayout';

const COOLDOWN = 60;
const link = { color: 'var(--color-primary)' } as const;

// Forgot password, in two steps on one page: ask for a code by email, then enter it with a new password.
// Doctors and patients only; the server answers the same for any email so nobody can probe for accounts.
export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function sendCode(e?: FormEvent) {
    e?.preventDefault();
    setError('');
    setNote('');
    if (!email.trim()) return setError('Email is required.');
    setLoading(true);
    try {
      await forgotPassword(email.trim());
      setStep('code');
      setWait(COOLDOWN);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  async function resend() {
    setError('');
    try {
      await forgotPassword(email.trim());
      setNote('If that email has an account, a new code is on its way.');
      setWait(COOLDOWN);
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function submitReset(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!/^\d{6}$/.test(code.replace(/\s/g, ''))) return setError('Enter the 6 digits from the email.');
    if (password.length < 8) return setError('The new password must be at least 8 characters.');
    setLoading(true);
    try {
      await resetPassword(email.trim(), code.replace(/\s/g, ''), password);
      navigate('/login', { replace: true, state: { notice: 'Password changed. Log in with your new password.' } });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  const errorLine = error && <p style={{ color: 'var(--color-error)', fontSize: 14 }}>⚠ {error}</p>;

  if (step === 'email') {
    return (
      <AuthLayout
        heading="Back Into Your Records"
        tagline="Forgot your password? We email a code to the address you registered with."
        title="Reset your password"
        subtitle="Enter your email and we will send you a 6-digit code."
        onSubmit={sendCode}
        form={
          <>
            <Input label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            {errorLine}
            <Button type="submit" loading={loading}>Send code</Button>
            <p style={{ textAlign: 'center', marginTop: 16, color: 'var(--color-text-secondary)' }}>
              <Link to="/login" style={link}>Back to log in</Link>
            </p>
          </>
        }
      />
    );
  }

  return (
    <AuthLayout
      heading="Back Into Your Records"
      tagline="Forgot your password? We email a code to the address you registered with."
      title="Choose a new password"
      subtitle={`If ${email.trim()} has an account, we sent a 6-digit code. It works for 10 minutes. Look in spam if you do not see it.`}
      onSubmit={submitReset}
      form={
        <>
          <Input label="Code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} value={code} onChange={(e) => setCode(e.target.value)} />
          <Input label="New password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          {errorLine}
          {note && <p style={{ color: 'var(--color-text-secondary)', fontSize: 14 }}>{note}</p>}
          <Button type="submit" loading={loading}>Change password</Button>
          <p style={{ textAlign: 'center', marginTop: 16, color: 'var(--color-text-secondary)' }}>
            Did not get it?{' '}
            <button type="button" onClick={resend} disabled={wait > 0}
              style={{ background: 'none', border: 0, padding: 0, font: 'inherit', cursor: wait > 0 ? 'default' : 'pointer', color: wait > 0 ? 'var(--color-text-secondary)' : 'var(--color-primary)', textDecoration: wait > 0 ? 'none' : 'underline' }}>
              {wait > 0 ? `Send a new code in ${wait}s` : 'Send a new code'}
            </button>
          </p>
          <p style={{ textAlign: 'center', marginTop: 4, color: 'var(--color-text-secondary)' }}>
            <button type="button" onClick={() => { setStep('email'); setError(''); setNote(''); setCode(''); }}
              style={{ background: 'none', border: 0, padding: 0, font: 'inherit', cursor: 'pointer', ...link, textDecoration: 'underline' }}>
              Wrong email?
            </button>
          </p>
        </>
      }
    />
  );
}
