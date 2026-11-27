/**
 * Webhook signature validation utilities
 * Ensures webhook requests are authentic and not tampered with
 */

import { compareExactMoney, normalizeExactMoney } from '@/lib/exact-money';

/**
 * Verify webhook signature using HMAC
 * @param payload Request payload
 * @param signature Signature from webhook headers
 * @param secret Webhook secret key
 * @returns True if signature is valid
 */
export async function verifyWebhookSignature(
  payload: string,
  signature: string,
  secret: string
): Promise<boolean> {
  try {
    // Convert secret to Uint8Array
    const encoder = new TextEncoder();
    const keyData = encoder.encode(secret);

    // Import the key for HMAC
    const key = await crypto.subtle.importKey(
      'raw',
      keyData,
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );

    // Create signature
    const dataBuffer = encoder.encode(payload);
    const signatureBuffer = await crypto.subtle.sign('HMAC', key, dataBuffer);

    // Convert to hex string
    const hashArray = Array.from(new Uint8Array(signatureBuffer));
    const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

    // Compare signatures (constant-time comparison)
    return timingSafeEqual(hashHex, signature.toLowerCase());
  } catch (error) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Webhook signature verification failed:', error);
    return false;
  }
}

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

/**
 * Generate webhook signature for outgoing webhooks
 */
export async function generateWebhookSignature(
  payload: string,
  secret: string
): Promise<string> {
  const encoder = new TextEncoder();
  const keyData = encoder.encode(secret);

  const key = await crypto.subtle.importKey(
    'raw',
    keyData,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const dataBuffer = encoder.encode(payload);
  const signatureBuffer = await crypto.subtle.sign('HMAC', key, dataBuffer);

  const hashArray = Array.from(new Uint8Array(signatureBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Validate webhook timestamp to prevent replay attacks
 * @param timestamp Unix timestamp from webhook
 * @param toleranceSeconds Maximum age of webhook in seconds (default: 5 minutes)
 */
export function validateWebhookTimestamp(
  timestamp: number,
  toleranceSeconds: number = 300
): boolean {
  const now = Math.floor(Date.now() / 1000);
  const age = now - timestamp;

  return age >= 0 && age <= toleranceSeconds;
}

/**
 * Parse and validate M-Pesa callback signature
 */
export function validateMpesaCallback(
  payload: Record<string, unknown>,
  expectedShortcode?: string
): { valid: boolean; error?: string } {
  // Validate required fields
  if (!payload.TransID || !payload.TransAmount || !payload.MSISDN) {
    return { valid: false, error: 'Missing required M-Pesa fields' };
  }

  // Validate shortcode if provided
  if (expectedShortcode && payload.BusinessShortCode !== expectedShortcode) {
    return { valid: false, error: 'Invalid business shortcode' };
  }

  // Validate amount is positive
  const amount = normalizeExactMoney(payload.TransAmount);
  if (amount === null || compareExactMoney(amount, '0.00') !== 1) {
    return { valid: false, error: 'Invalid transaction amount' };
  }

  return { valid: true };
}

/**
 * Validate Stripe webhook signature
 */
export async function validateStripeSignature(
  payload: string,
  signature: string,
  secret: string
): Promise<boolean> {
  try {
    // Stripe uses format: t=timestamp,v1=signature
    const elements = signature.split(',');
    const timestamp = elements.find(e => e.startsWith('t='))?.split('=')[1];
    const sig = elements.find(e => e.startsWith('v1='))?.split('=')[1];

    if (!timestamp || !sig) {
      return false;
    }

    // Validate timestamp (within 5 minutes)
    if (!validateWebhookTimestamp(parseInt(timestamp))) {
      return false;
    }

    // Verify signature
    const signedPayload = `${timestamp}.${payload}`;
    return await verifyWebhookSignature(signedPayload, sig, secret);
  } catch {
    return false;
  }
}
