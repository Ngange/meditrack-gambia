export type Role = 'patient' | 'admin' | 'provider';

export type AuthUser = {
  userId: string;
  email: string;
  role: Role;
  /** True while the account still has a temporary password. */
  mustChangePassword?: boolean;
};

export type LoginResponse = {
  token: string;
  user: AuthUser;
};

/** What registration answers while the emailed code is still to be entered. No login yet. */
export type VerificationPending = {
  verificationRequired: true;
  email: string;
  /** False if the email could not be sent; the person taps Resend. */
  emailSent: boolean;
};
