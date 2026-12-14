import { request } from './client';

export type AuthUser = { userId: string; email: string; role: 'patient' | 'admin' | 'provider' };
export type AuthResponse = { token: string; user: AuthUser };

export const login = (email: string, password: string) =>
  request<AuthResponse>('/auth/login', { method: 'POST', body: { email, password }, auth: false });

export const register = (email: string, password: string, firstName: string, lastName: string) =>
  request<AuthResponse>('/auth/register', {
    method: 'POST',
    body: { email, password, firstName, lastName },
    auth: false,
  });

export const forgotPassword = (email: string) =>
  request<{ sent: boolean }>('/auth/forgot-password', { method: 'POST', body: { email }, auth: false });

export const resetPassword = (email: string, code: string, newPassword: string) =>
  request<{ reset: boolean }>('/auth/reset-password', { method: 'POST', body: { email, code, newPassword }, auth: false });
