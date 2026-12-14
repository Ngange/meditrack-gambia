import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { errorMessage } from '@/api';
import { forgotPassword, resetPassword } from '@/api/auth';
import { KeyboardScreen } from '@/components/layout/KeyboardScreen';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { FormError } from '@/components/ui/form-error';
import { Input } from '@/components/ui/input';
import { Spacing } from '@/constants/theme';

import { AuthFooter } from './AuthFooter';

// Forgot password: ask for a code by email, then enter it with a new password. Works for patients and doctors.
export function ForgotScreen() {
  const [step, setStep] = useState<'email' | 'code' | 'done'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);

  async function run(action: () => Promise<void>) {
    setError('');
    setNote('');
    setLoading(true);
    try {
      await action();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  const sendCode = () =>
    run(async () => {
      if (!email.trim()) throw new Error('Email is required.');
      await forgotPassword(email.trim());
      setStep('code');
    });

  const resend = () =>
    run(async () => {
      await forgotPassword(email.trim());
      setNote('If that email has an account, a new code is on its way.');
    });

  const change = () =>
    run(async () => {
      const digits = code.replace(/\s/g, '');
      if (!/^\d{6}$/.test(digits)) throw new Error('Enter the 6 digits from the email.');
      if (password.length < 8) throw new Error('The new password must be at least 8 characters.');
      await resetPassword(email.trim(), digits, password);
      setStep('done');
    });

  if (step === 'done') {
    return (
      <KeyboardScreen centered>
        <ThemedView style={styles.heading}>
          <ThemedText type="title">Password changed</ThemedText>
          <ThemedText themeColor="textSecondary">Log in with your new password.</ThemedText>
        </ThemedView>
        <Button title="Go to log in" onPress={() => router.replace('/login')} />
      </KeyboardScreen>
    );
  }

  return (
    <KeyboardScreen centered>
      <ThemedView style={styles.heading}>
        <ThemedText type="title">Reset password</ThemedText>
        <ThemedText themeColor="textSecondary">
          {step === 'email'
            ? 'Enter your email and we will send you a 6-digit code.'
            : `If ${email.trim()} has an account, we sent a 6-digit code. It works for 10 minutes. Check spam too.`}
        </ThemedText>
      </ThemedView>

      <ThemedView style={styles.form}>
        {step === 'email' ? (
          <>
            <Input label="Email" placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" value={email} onChangeText={setEmail} />
            <FormError message={error} />
            <Button title="Send code" onPress={sendCode} loading={loading} />
          </>
        ) : (
          <>
            <Input label="Code" placeholder="6 digits" keyboardType="number-pad" autoComplete="one-time-code" value={code} onChangeText={setCode} />
            <Input label="New password" placeholder="At least 8 characters" secureTextEntry autoComplete="new-password" value={password} onChangeText={setPassword} />
            <FormError message={error} />
            {note ? <ThemedText themeColor="textSecondary">{note}</ThemedText> : null}
            <Button title="Change password" onPress={change} loading={loading} />
            <Button title="Send a new code" onPress={resend} disabled={loading} />
          </>
        )}
      </ThemedView>

      <AuthFooter prompt="Remembered it?" linkLabel="Log in" href="/login" />
    </KeyboardScreen>
  );
}

const styles = StyleSheet.create({
  heading: { gap: Spacing.one },
  form: { gap: Spacing.three },
});
