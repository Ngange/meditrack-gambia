import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';

import { errorMessage, resendCode, verifyEmail } from '@/api';
import { KeyboardScreen } from '@/components/layout/KeyboardScreen';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { FormError } from '@/components/ui/form-error';
import { Input } from '@/components/ui/input';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';

import { clearPending, getPending } from './pending';

const COOLDOWN = 60;

/** Step two of registering: the 6-digit code that was emailed. A right code signs the patient in. */
export function VerifyScreen() {
  const { signIn } = useAuth();
  const [pending] = useState(getPending);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [note, setNote] = useState(pending?.emailSent === false ? 'We could not send the email. Tap "Send a new code".' : '');
  const [loading, setLoading] = useState(false);
  const [wait, setWait] = useState(pending?.emailSent === false ? 0 : COOLDOWN);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  // Nothing to verify (the app was restarted, or this screen was opened some other way).
  useEffect(() => {
    if (!pending) router.replace('/login');
  }, [pending]);
  if (!pending) return null;

  async function submit() {
    const digits = code.replace(/\s/g, '');
    setError('');
    if (!/^\d{6}$/.test(digits)) return setError('Enter the 6 digits from the email.');
    setLoading(true);
    try {
      await verifyEmail(pending!.email, digits);
      await signIn(pending!.email, pending!.password);
      clearPending();
      router.replace('/');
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
      await resendCode(pending!.email);
      setNote(`A new code was sent to ${pending!.email}.`);
      setWait(COOLDOWN);
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  function back() {
    clearPending();
    router.replace('/register');
  }

  return (
    <KeyboardScreen centered>
      <ThemedView style={styles.heading}>
        <ThemedText type="title">Check your email</ThemedText>
        <ThemedText themeColor="textSecondary">
          We sent a 6-digit code to {pending.email}. It works for 10 minutes. Look in spam if you do not see it.
        </ThemedText>
      </ThemedView>

      <ThemedView style={styles.form}>
        <Input label="Code" placeholder="123456" keyboardType="number-pad" autoComplete="one-time-code" maxLength={7} value={code} onChangeText={setCode} />
        <FormError message={error} />
        {note ? <ThemedText themeColor="textSecondary">{note}</ThemedText> : null}
        <Button title="Verify and continue" onPress={submit} loading={loading} />
        <Button title={wait > 0 ? `Send a new code in ${wait}s` : 'Send a new code'} variant="secondary" onPress={resend} disabled={wait > 0} />
        <Button title="Wrong email? Register again" variant="secondary" onPress={back} />
      </ThemedView>
    </KeyboardScreen>
  );
}

const styles = StyleSheet.create({
  heading: { gap: Spacing.one },
  form: { gap: Spacing.three },
});
