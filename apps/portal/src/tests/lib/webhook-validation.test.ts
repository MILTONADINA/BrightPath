import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn() },
}));

import {
  verifyWebhookSignature,
  generateWebhookSignature,
  validateWebhookTimestamp,
  validateMpesaCallback,
  validateStripeSignature,
} from '@/lib/webhook-validation';

const SECRET = 'my-webhook-secret';
const PAYLOAD = '{"event":"payment.completed","amount":1000}';

describe('generateWebhookSignature()', () => {
  it('returns a hex string', async () => {
    const sig = await generateWebhookSignature(PAYLOAD, SECRET);
    expect(typeof sig).toBe('string');
    expect(sig).toMatch(/^[0-9a-f]+$/);
  });

  it('produces consistent signature for same input', async () => {
    const sig1 = await generateWebhookSignature(PAYLOAD, SECRET);
    const sig2 = await generateWebhookSignature(PAYLOAD, SECRET);
    expect(sig1).toBe(sig2);
  });

  it('produces different signatures for different secrets', async () => {
    const sig1 = await generateWebhookSignature(PAYLOAD, 'secret-a');
    const sig2 = await generateWebhookSignature(PAYLOAD, 'secret-b');
    expect(sig1).not.toBe(sig2);
  });

  it('produces different signatures for different payloads', async () => {
    const sig1 = await generateWebhookSignature('payload-a', SECRET);
    const sig2 = await generateWebhookSignature('payload-b', SECRET);
    expect(sig1).not.toBe(sig2);
  });
});

describe('verifyWebhookSignature()', () => {
  it('returns true for a valid signature', async () => {
    const sig = await generateWebhookSignature(PAYLOAD, SECRET);
    const valid = await verifyWebhookSignature(PAYLOAD, sig, SECRET);
    expect(valid).toBe(true);
  });

  it('returns false for an incorrect signature', async () => {
    const valid = await verifyWebhookSignature(PAYLOAD, 'wrong-signature', SECRET);
    expect(valid).toBe(false);
  });

  it('returns false for correct sig but wrong secret', async () => {
    const sig = await generateWebhookSignature(PAYLOAD, SECRET);
    const valid = await verifyWebhookSignature(PAYLOAD, sig, 'different-secret');
    expect(valid).toBe(false);
  });

  it('returns false for tampered payload', async () => {
    const sig = await generateWebhookSignature(PAYLOAD, SECRET);
    const valid = await verifyWebhookSignature(PAYLOAD + 'tampered', sig, SECRET);
    expect(valid).toBe(false);
  });

  it('is case-insensitive for the signature', async () => {
    const sig = await generateWebhookSignature(PAYLOAD, SECRET);
    const valid = await verifyWebhookSignature(PAYLOAD, sig.toUpperCase(), SECRET);
    expect(valid).toBe(true);
  });

  it('returns false for length-mismatched signature', async () => {
    const valid = await verifyWebhookSignature(PAYLOAD, 'abc', SECRET);
    expect(valid).toBe(false);
  });
});

describe('validateWebhookTimestamp()', () => {
  it('returns true for a recent timestamp (within 300s)', () => {
    const now = Math.floor(Date.now() / 1000);
    expect(validateWebhookTimestamp(now)).toBe(true);
    expect(validateWebhookTimestamp(now - 299)).toBe(true);
  });

  it('returns false for an expired timestamp', () => {
    const now = Math.floor(Date.now() / 1000);
    expect(validateWebhookTimestamp(now - 301)).toBe(false);
  });

  it('returns false for a future timestamp', () => {
    const future = Math.floor(Date.now() / 1000) + 60;
    expect(validateWebhookTimestamp(future)).toBe(false);
  });

  it('respects custom tolerance in seconds', () => {
    const now = Math.floor(Date.now() / 1000);
    expect(validateWebhookTimestamp(now - 60, 30)).toBe(false);
    expect(validateWebhookTimestamp(now - 10, 30)).toBe(true);
  });
});

describe('validateMpesaCallback()', () => {
  const validPayload = {
    TransID: 'TXN123456',
    TransAmount: '1500',
    MSISDN: '254712345678',
    BusinessShortCode: '174379',
  };

  it('returns valid: true for a correct callback', () => {
    const result = validateMpesaCallback(validPayload);
    expect(result.valid).toBe(true);
  });

  it('returns error when TransID is missing', () => {
    const { TransID, ...rest } = validPayload;
    const result = validateMpesaCallback(rest);
    expect(result.valid).toBe(false);
    expect(result.error).toContain('Missing required');
  });

  it('returns error when TransAmount is missing', () => {
    const { TransAmount, ...rest } = validPayload;
    const result = validateMpesaCallback(rest);
    expect(result.valid).toBe(false);
  });

  it('returns error when MSISDN is missing', () => {
    const { MSISDN, ...rest } = validPayload;
    const result = validateMpesaCallback(rest);
    expect(result.valid).toBe(false);
  });

  it('returns error for invalid (zero) amount', () => {
    const result = validateMpesaCallback({ ...validPayload, TransAmount: '0' });
    expect(result.valid).toBe(false);
    expect(result.error).toContain('Invalid transaction amount');
  });

  it('returns error for non-numeric amount', () => {
    const result = validateMpesaCallback({ ...validPayload, TransAmount: 'abc' });
    expect(result.valid).toBe(false);
  });

  it('validates shortcode when expectedShortcode is provided', () => {
    const result = validateMpesaCallback(validPayload, '174379');
    expect(result.valid).toBe(true);
  });

  it('returns error for shortcode mismatch', () => {
    const result = validateMpesaCallback(validPayload, '999999');
    expect(result.valid).toBe(false);
    expect(result.error).toContain('Invalid business shortcode');
  });
});

describe('validateStripeSignature()', () => {
  it('returns false when signature header is missing required parts', async () => {
    const result = await validateStripeSignature(PAYLOAD, 'invalid-sig', SECRET);
    expect(result).toBe(false);
  });

  it('returns false when timestamp is expired', async () => {
    const oldTs = Math.floor(Date.now() / 1000) - 400;
    const sig = await generateWebhookSignature(`${oldTs}.${PAYLOAD}`, SECRET);
    const stripeHeader = `t=${oldTs},v1=${sig}`;
    const result = await validateStripeSignature(PAYLOAD, stripeHeader, SECRET);
    expect(result).toBe(false);
  });

  it('returns true for a valid Stripe signature with current timestamp', async () => {
    const ts = Math.floor(Date.now() / 1000);
    const signedPayload = `${ts}.${PAYLOAD}`;
    const sig = await generateWebhookSignature(signedPayload, SECRET);
    const stripeHeader = `t=${ts},v1=${sig}`;
    const result = await validateStripeSignature(PAYLOAD, stripeHeader, SECRET);
    expect(result).toBe(true);
  });
});
