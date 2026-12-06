import { createContext } from 'react';
import type { ProviderRegistration } from '../api/auth';
import type { AuthUser, VerificationPending } from '../types/auth';

export type AuthContextValue = {
  user: AuthUser | null;
  signIn: (email: string, password: string) => Promise<void>;
  /** Resolves to the pending-code answer when the email must be verified first, or null when signed in straight away. */
  signUp: (email: string, password: string, firstName: string, lastName: string) => Promise<VerificationPending | null>;
  signUpProvider: (input: ProviderRegistration) => Promise<VerificationPending | null>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  signOut: () => void;
};

export const AuthContext = createContext<AuthContextValue | null>(null);
