import type { LoginResponse, VerificationPending } from '../types/auth';
import { request } from './client';

export function login(email: string, password: string) {
  return request<LoginResponse>('/auth/login', { method: 'POST', body: { email, password }, auth: false });
}

export type ProviderRegistration = {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  licenceNumber: string;
  facilityName: string;
  specialty?: string;
};

export function registerProvider(input: ProviderRegistration) {
  return request<LoginResponse | VerificationPending>('/auth/register-provider', { method: 'POST', body: input, auth: false });
}

export function register(email: string, password: string, firstName: string, lastName: string) {
  return request<LoginResponse | VerificationPending>('/auth/register', {
    method: 'POST',
    body: { email, password, firstName, lastName },
    auth: false,
  });
}

/** Choose a new password. Returns a fresh login token. */
export function changePassword(currentPassword: string, newPassword: string) {
  return request<{ token: string }>('/auth/change-password', { method: 'POST', body: { currentPassword, newPassword } });
}

export function verifyEmail(email: string, code: string) {
  return request<{ verified: boolean }>('/auth/verify-email', { method: 'POST', body: { email, code }, auth: false });
}

export function resendCode(email: string) {
  return request<{ sent: boolean }>('/auth/resend-code', { method: 'POST', body: { email }, auth: false });
}

export function forgotPassword(email: string) {
  return request<{ sent: boolean }>('/auth/forgot-password', { method: 'POST', body: { email }, auth: false });
}

export function resetPassword(email: string, code: string, newPassword: string) {
  return request<{ reset: boolean }>('/auth/reset-password', { method: 'POST', body: { email, code, newPassword }, auth: false });
}
