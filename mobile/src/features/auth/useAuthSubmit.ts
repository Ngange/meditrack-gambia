import { router } from 'expo-router';
import { useState } from 'react';

import { ApiError, errorMessage } from '@/api';

import { setPending, VerificationRequired } from './pending';

/**
 * Runs a sign-in or sign-up call, tracks loading and the error message, and goes Home on success.
 * If the server wants the emailed code first, goes to the code screen instead (credentials = what to sign in with after).
 */
export function useAuthSubmit() {
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState('');

  async function submit(action: () => Promise<void>, credentials?: { email: string; password: string }) {
    setFormError('');
    setLoading(true);
    try {
      await action();
      router.replace('/');
    } catch (err) {
      if (credentials && (err instanceof VerificationRequired || (err instanceof ApiError && err.code === 'email_not_verified'))) {
        setPending({ ...credentials, emailSent: err instanceof VerificationRequired ? err.emailSent : true });
        (router.push as (href: string) => void)('/verify');
        return;
      }
      setFormError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return { loading, formError, submit };
}
