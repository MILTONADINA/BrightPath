/**
 * Unified CSRF (Cross-Site Request Forgery) Protection
 * Consolidates all CSRF functionality into one module
 */

import { secureStorage } from './secure-storage';
import { logger } from './logger';

const CSRF_TOKEN_KEY = 'csrf_token';
const CSRF_HEADER_NAME = 'X-CSRF-Token';
const CSRF_TOKEN_EXPIRY_MINUTES = 60;

/**
 * Generate a cryptographically secure CSRF token
 */
export async function generateCsrfToken(): Promise<string> {
  try {
    const array = new Uint8Array(32);
    crypto.getRandomValues(array);
    const token = Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
    
    await secureStorage.setItem(CSRF_TOKEN_KEY, token, CSRF_TOKEN_EXPIRY_MINUTES);
    
    logger.debug('CSRF token generated');
    return token;
  } catch (error) {
    logger.error('Failed to generate CSRF token', error);
    throw error;
  }
}

// Alias for backward compatibility
export const generateCSRFToken = generateCsrfToken;

/**
 * Get current CSRF token (generates new one if expired)
 */
export async function getCsrfToken(): Promise<string> {
  try {
    let token = await secureStorage.getItem<string>(CSRF_TOKEN_KEY);
    
    if (!token) {
      token = await generateCsrfToken();
    }
    
    return token;
  } catch (error) {
    logger.error('Failed to get CSRF token', error);
    throw error;
  }
}

// Alias for backward compatibility
export const getCSRFToken = getCsrfToken;

/**
 * Validate CSRF token from request (timing-safe comparison)
 */
export async function validateCsrfToken(token: string): Promise<boolean> {
  try {
    const storedToken = await secureStorage.getItem<string>(CSRF_TOKEN_KEY);
    
    if (!storedToken || !token) {
      return false;
    }
    
    // Timing-safe comparison to prevent timing attacks
    return timingSafeEqual(storedToken, token);
  } catch (error) {
    logger.error('Failed to validate CSRF token', error);
    return false;
  }
}

// Alias for backward compatibility
export const validateCSRFToken = validateCsrfToken;

/**
 * Add CSRF token to request headers
 */
export async function addCSRFHeader(headers: HeadersInit = {}): Promise<HeadersInit> {
  try {
    const token = await getCSRFToken();
    
    return {
      ...headers,
      [CSRF_HEADER_NAME]: token,
    };
  } catch (error) {
    logger.warn('Failed to add CSRF header, proceeding without it', { error: String(error) });
    return headers;
  }
}

/**
 * Clear CSRF token (call on logout)
 */
export async function clearCsrfToken(): Promise<void> {
  try {
    await secureStorage.removeItem(CSRF_TOKEN_KEY);
    logger.debug('CSRF token cleared');
  } catch (error) {
    logger.error('Failed to clear CSRF token', error);
  }
}

// Alias for backward compatibility
export const clearCSRFToken = clearCsrfToken;

/**
 * Timing-safe string comparison to prevent timing attacks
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
