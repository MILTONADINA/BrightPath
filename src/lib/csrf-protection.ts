/**
 * CSRF (Cross-Site Request Forgery) protection utilities
 */

import { secureStorage } from './secure-storage';

const CSRF_TOKEN_KEY = 'csrf_token';
const CSRF_HEADER_NAME = 'X-CSRF-Token';

/**
 * Generate a new CSRF token
 */
export async function generateCSRFToken(): Promise<string> {
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  const token = Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
  
  // Store token securely with 1 hour expiry
  await secureStorage.setItem(CSRF_TOKEN_KEY, token, 60);
  
  return token;
}

/**
 * Get current CSRF token (generates new one if expired)
 */
export async function getCSRFToken(): Promise<string> {
  let token = await secureStorage.getItem<string>(CSRF_TOKEN_KEY);
  
  if (!token) {
    token = await generateCSRFToken();
  }
  
  return token;
}

/**
 * Validate CSRF token from request
 */
export async function validateCSRFToken(token: string): Promise<boolean> {
  const storedToken = await secureStorage.getItem<string>(CSRF_TOKEN_KEY);
  
  if (!storedToken || !token) {
    return false;
  }
  
  // Timing-safe comparison
  return timingSafeEqual(storedToken, token);
}

/**
 * Add CSRF token to request headers
 */
export async function addCSRFHeader(headers: HeadersInit = {}): Promise<HeadersInit> {
  const token = await getCSRFToken();
  
  return {
    ...headers,
    [CSRF_HEADER_NAME]: token,
  };
}

/**
 * Timing-safe string comparison
 */
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }
  
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  
  return result === 0;
}

/**
 * Clear CSRF token (call on logout)
 */
export async function clearCSRFToken(): Promise<void> {
  await secureStorage.removeItem(CSRF_TOKEN_KEY);
}
