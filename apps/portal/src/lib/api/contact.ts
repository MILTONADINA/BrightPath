/**
 * Public Contact / Lead-Capture API
 *
 * Submits the public /contact form (general enquiry, Request-a-Demo, Careers)
 * to the backend's public, unauthenticated POST /contact endpoint. No JWT is
 * required — the backend rate-limits by IP and emails the lead to admin.
 */

import { backendApi } from './backendApi';

export interface ContactFormPayload {
  name: string;
  email: string;
  subject?: string;
  message: string;
  /** Lead origin: 'general' | 'demo' | 'careers' */
  type?: string;
}

/**
 * POST the contact form. Resolves on a 2xx response; rejects on
 * non-2xx/network errors so the caller can keep the form populated for retry.
 */
export async function submitContactForm(
  payload: ContactFormPayload,
): Promise<{ success: boolean }> {
  const { data } = await backendApi.post<{ success: boolean }>(
    '/contact',
    payload,
  );
  return data ?? { success: true };
}
