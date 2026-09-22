import axios from 'axios';
import { backendApi } from '@/lib/api/backendApi';

export function bufferToBase64Url(buffer: ArrayBuffer): string {
  return btoa(String.fromCharCode(...new Uint8Array(buffer)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '');
}

export function base64UrlToBuffer(base64url: string): ArrayBuffer {
  const remainder = base64url.length % 4;
  if (remainder === 1) throw new Error('Invalid base64url value');
  const padding = remainder === 0 ? '' : '='.repeat(4 - remainder);
  const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/') + padding;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes.buffer;
}

export async function retryPasskeyRegistrationVerification(
  body: Record<string, unknown>,
) {
  try {
    return (await backendApi.post('/auth/passkeys/registration/verify', body))
      .data;
  } catch (error) {
    const ambiguous =
      !axios.isAxiosError(error) ||
      !error.response ||
      error.response.status >= 500;
    if (!ambiguous) throw error;
    // A commit acknowledgement may have been lost. Retry only the identical
    // attestation so the backend's durable receipt can recover the outcome.
    return (await backendApi.post('/auth/passkeys/registration/verify', body))
      .data;
  }
}

export function passkeyError(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const body = error.response?.data as
      { error?: { message?: unknown }; message?: unknown } | undefined;
    const message = body?.error?.message ?? body?.message;
    return typeof message === 'string' && message ? message : fallback;
  }
  return error instanceof Error ? error.message : fallback;
}
