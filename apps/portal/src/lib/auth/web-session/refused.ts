/**
 * INV-SEC-030: the backend refuses a handful of ceremonies for a cookie
 * principal (a new passkey, an MFA enrolment change, an impersonation start, a
 * password change without proof of the old one) with this stable code. The
 * shared API client turns that refusal into ONE typed error with fixed copy, so
 * a screen that was not gated still tells the person the truth instead of
 * "Request failed with status code 403".
 */
export const WEB_SESSION_REFUSED_CODE = 'WEB_SESSION_CEREMONY_UNAVAILABLE';

export class WebSessionRefusedError extends Error {
  constructor() {
    super('This action is not available in the web portal yet.');
    this.name = 'WebSessionRefusedError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function isWebSessionRefusal(error: unknown): boolean {
  if (!isRecord(error) || !isRecord(error.response)) return false;
  const { status, data } = error.response;
  return (
    status === 403 &&
    isRecord(data) &&
    isRecord(data.error) &&
    data.error.code === WEB_SESSION_REFUSED_CODE
  );
}
