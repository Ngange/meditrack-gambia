import { request } from './client';

export type AuthUser = { userId: string; email: string; role: 'patient' | 'admin' | 'provider' };
export type DeviceInfo = { name: string; platform: 'android'; deviceKey?: string };
export type AuthResponse = { token: string; user: AuthUser; device?: { device_id: string; device_key: string } };

export const login = (email: string, password: string, device?: DeviceInfo) =>
  request<AuthResponse>('/auth/login', { method: 'POST', body: { email, password, device }, auth: false });

/** What registration answers while the emailed code is still to be entered: no login token yet. */
export type PendingVerification = { verificationRequired: true; email: string; emailSent: boolean };

export const register = (email: string, password: string, firstName: string, lastName: string, device?: DeviceInfo) =>
  request<AuthResponse | PendingVerification>('/auth/register', {
    method: 'POST',
    body: { email, password, firstName, lastName, device },
    auth: false,
  });

/** Trades the phone's device key for a fresh login token (and a replacement key) without the password. */
export const deviceRefresh = (deviceKey: string) =>
  request<AuthResponse>('/auth/device-refresh', { method: 'POST', body: { deviceKey }, auth: false });

export const verifyEmail = (email: string, code: string) =>
  request<{ verified: boolean }>('/auth/verify-email', { method: 'POST', body: { email, code }, auth: false });

export const resendCode = (email: string) =>
  request<{ sent: boolean }>('/auth/resend-code', { method: 'POST', body: { email }, auth: false });

export const forgotPassword = (email: string) =>
  request<{ sent: boolean }>('/auth/forgot-password', { method: 'POST', body: { email }, auth: false });

export const resetPassword = (email: string, code: string, newPassword: string) =>
  request<{ reset: boolean }>('/auth/reset-password', { method: 'POST', body: { email, code, newPassword }, auth: false });
