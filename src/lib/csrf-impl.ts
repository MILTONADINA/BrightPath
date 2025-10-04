/**
 * CSRF protection implementation
 */

import { getCsrfToken } from './csrf';

export function addCSRFHeader(): Record<string, string> {
  // For synchronous use, return empty headers and warn
  console.warn('Using synchronous CSRF - token may not be available');
  return {};
}

export async function addCSRFHeaderAsync(): Promise<Record<string, string>> {
  const token = await getCsrfToken();
  if (!token) {
    console.warn('CSRF token not available');
    return {};
  }
  
  return {
    'X-CSRF-Token': token,
  };
}
