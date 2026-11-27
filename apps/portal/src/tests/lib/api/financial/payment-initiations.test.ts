/**
 * Gateway-initiation money is an EXACT DECIMAL STRING on the wire
 * (INV-MONEY-002).
 *
 * `StripeIntentDto.amount` and `MobileMoneyInitiateDto.amount` are guarded by
 * `@IsExactMoney` (backend/src/common/exact-money.decorator.ts), which accepts
 * ONLY a string matching /^(0|[1-9]\d*)(\.\d{1,2})?$/ — a JSON number is
 * rejected outright with 400. Until the client stopped sending numbers, every
 * card and mobile-money initiation from the portal failed in production.
 *
 * These tests assert the request body against the DECORATOR'S OWN regex, so a
 * client that starts sending a number, an exponent form, or a rounded float
 * fails here instead of at a real payer's phone.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockPost = vi.fn();

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    get: vi.fn(),
    post: (...args: unknown[]) => mockPost(...args),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

import {
  createStripePaymentIntent,
  initiateMTNPayment,
  initiateAirtelPayment,
} from '@/lib/api/financial';

/** The exact pattern `@IsExactMoney` validates against, copied verbatim. */
const IS_EXACT_MONEY = /^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/;

const INVOICE = '11111111-1111-4111-8111-111111111111';

function postedBody(): Record<string, unknown> {
  expect(mockPost).toHaveBeenCalledTimes(1);
  return mockPost.mock.calls[0][1] as Record<string, unknown>;
}

describe('gateway initiation money crosses the wire as an exact decimal string', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPost.mockResolvedValue({ data: { success: true } });
  });

  it('POST /finance/stripe/create-intent sends amount as a string, never a number', async () => {
    await createStripePaymentIntent(INVOICE, 50000);

    const body = postedBody();
    expect(typeof body.amount).toBe('string');
    expect(body.amount).toBe('50000.00');
    expect(body.amount as string).toMatch(IS_EXACT_MONEY);
  });

  it('POST /finance/payments/mtn/initiate sends amount as a string, never a number', async () => {
    await initiateMTNPayment(INVOICE, '256700000000', 7500.5, 'mtn-ref-1');

    const body = postedBody();
    expect(typeof body.amount).toBe('string');
    expect(body.amount).toBe('7500.50');
    expect(body.amount as string).toMatch(IS_EXACT_MONEY);
  });

  it('POST /finance/payments/airtel/initiate sends amount as a string, never a number', async () => {
    await initiateAirtelPayment(INVOICE, '256750000000', 4200, 'airtel-ref-1');

    const body = postedBody();
    expect(typeof body.amount).toBe('string');
    expect(body.amount).toBe('4200.00');
    expect(body.amount as string).toMatch(IS_EXACT_MONEY);
  });

  it("keeps the payer's typed text exact instead of round-tripping it through a float", async () => {
    // 1234.10 has no exact IEEE-754 representation; the typed text must survive
    // by value, not by whatever the nearest double prints as.
    await initiateMTNPayment(INVOICE, '256700000000', '1234.10', 'mtn-ref-2');

    expect(postedBody().amount).toBe('1234.10');
  });

  it('refuses a float that cannot be carried exactly rather than rounding it', async () => {
    await expect(
      initiateAirtelPayment(INVOICE, '256750000000', 0.1 + 0.2, 'airtel-ref-2'),
    ).rejects.toThrow(/at most 2 decimal places/);

    // Nothing may reach the gateway: a rounded charge is worse than a refusal.
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('refuses NaN / Infinity before they reach the gateway', async () => {
    await expect(
      createStripePaymentIntent(INVOICE, Number.NaN),
    ).rejects.toThrow(/at most 2 decimal places/);
    await expect(
      createStripePaymentIntent(INVOICE, Number.POSITIVE_INFINITY),
    ).rejects.toThrow(/at most 2 decimal places/);
    expect(mockPost).not.toHaveBeenCalled();
  });
});
