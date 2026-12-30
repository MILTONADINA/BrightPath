import { ServiceUnavailableException } from '@nestjs/common';

/**
 * Admission of a provider callback destination BEFORE any provider effect
 * (feature 55 FR-001: an admitted callback operation has its own contract).
 *
 * An STK push is only half a collection: Daraja reports the outcome to the
 * CallBackURL. A destination that is absent, not https, not a URL, or the
 * Safaricom API itself can never deliver that outcome to BrightPath, so the
 * initiation is refused with the existing 503 before a row is reserved and
 * before Daraja is contacted. There is no fallback host.
 */
const SAFARICOM_HOST = /(^|\.)safaricom\.co\.ke$/i;

export function admittedMpesaCallbackUrl(
  raw: string | undefined,
): string | null {
  const value = raw?.trim();
  if (!value) return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || !url.hostname) return null;
  if (SAFARICOM_HOST.test(url.hostname)) return null;
  return url.toString();
}

export function requireAdmittedMpesaCallbackUrl(
  raw: string | undefined,
): string {
  const callbackUrl = admittedMpesaCallbackUrl(raw);
  if (!callbackUrl) {
    throw new ServiceUnavailableException({
      code: 'MPESA_NOT_CONFIGURED',
      message:
        'M-Pesa is not configured for this tenant. Configure the canonical payment gateway before charging.',
    });
  }
  return callbackUrl;
}
