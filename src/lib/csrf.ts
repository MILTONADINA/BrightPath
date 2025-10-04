/**
 * CSRF protection utilities
 */

import { secureStorage } from './secure-storage';

const CSRF_TOKEN_KEY = 'csrf_token';
const CSRF_TOKEN_EXPIRY_MINUTES = 60;

export async function generateCsrfToken(): Promise<string> {
  const token = crypto.randomUUID();
  await secureStorage.setItem(CSRF_TOKEN_KEY, token, CSRF_TOKEN_EXPIRY_MINUTES);
  return token;
}

export async function getCsrfToken(): Promise<string | null> {
  return await secureStorage.getItem(CSRF_TOKEN_KEY);
}

export async function validateCsrfToken(token: string): Promise<boolean> {
  const storedToken = await getCsrfToken();
  return storedToken === token && token !== null;
}

export async function clearCsrfToken(): Promise<void> {
  await secureStorage.removeItem(CSRF_TOKEN_KEY);
}
