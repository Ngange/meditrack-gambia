// Between registering (or logging in to an account whose email is not verified yet) and entering the emailed
// code, the app needs the email and password to sign in once the code is right. They are kept here, in memory only:
// never in the address of the screen, never on disk, and cleared as soon as they are used.

export class VerificationRequired extends Error {
  email: string;
  emailSent: boolean;

  constructor(email: string, emailSent: boolean) {
    super('Verify your email to continue.');
    this.name = 'VerificationRequired';
    this.email = email;
    this.emailSent = emailSent;
  }
}

export type Pending = { email: string; password: string; emailSent: boolean };

let pending: Pending | null = null;

export const setPending = (p: Pending) => {
  pending = p;
};
export const getPending = () => pending;
export const clearPending = () => {
  pending = null;
};
