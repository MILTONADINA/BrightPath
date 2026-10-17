import { describe, it, expect, vi } from 'vitest';
import {
  StripeWebhookVerificationError,
  verifyStripeWebhookEvent,
} from '../../../../../supabase/functions/stripe-webhook/tenant-signing-secret';
import { deriveSubscriptionInvoiceRefundStatus } from '../../../../../supabase/functions/stripe-webhook/subscription-refund-coverage';
import { stripeAmountToDecimal } from '../../../../../supabase/functions/_shared/stripe-amount';

/**
 * Stripe Webhook Signature Verification Tests
 *
 * CRITICAL REQUIREMENT: Stripe webhooks must verify signatures to prevent:
 * - Fraudulent payment confirmations
 * - Replay attacks
 * - Data tampering
 *
 * Two kinds of test live here.
 *
 * The transport tests below fetch the function URL and only prove that an
 * unsigned or badly-signed request is rejected; in this environment they are
 * answered by the fetch stub in src/tests/setup/setup-tests.ts, so they cannot
 * pin an exact production status code. (The stub answers a missing signature
 * with 401; the deployed function answers 400. Both are rejections, which is
 * why the assertion accepts a set.)
 *
 * The rest execute the real edge-function modules. tenant-signing-secret.ts,
 * subscription-refund-coverage.ts and _shared/stripe-amount.ts are dependency
 * free TypeScript, so Vitest can run the same code Deno deploys and assert the
 * exact status codes and money values. index.ts itself is not importable here
 * (Deno.serve plus esm.sh Stripe), so end-to-end settlement — the RPC calls,
 * receipt and notification — stays owned by the Deno suite that CI runs via
 * `deno test supabase/functions/` in code-quality-gates.yml.
 */

const ENCRYPTION_KEY = 'tenant-webhook-test-key-32-characters-long';
const TENANT_A = '11111111-1111-1111-1111-111111111111';
const TENANT_WEBHOOK_SECRET = 'whsec_tenant_a';

const EVENT_BODY = JSON.stringify({
  id: 'evt_tenant_a',
  type: 'payment_intent.succeeded',
  data: { object: { id: 'pi_tenant_a', amount: 50_000, currency: 'usd' } },
});

type GatewayRow = {
  tenant_id: string;
  gateway: string;
  is_active: boolean;
  test_mode: boolean;
  settings: { _enc: string };
};

interface FakeQuery {
  select(columns?: string): FakeQuery;
  eq(column: string, value: unknown): FakeQuery;
  limit(count: number): Promise<{
    data: Array<{ tenant_id: string }> | null;
    error: { message: string } | null;
  }>;
  maybeSingle(): Promise<{
    data: GatewayRow | null;
    error: { message: string } | null;
  }>;
}

/**
 * Reproduces the envelope backend EncryptionService writes into
 * payment_gateway_settings.settings._enc: base64 of iv(16) | tag(16) | ciphertext,
 * AES-GCM under a PBKDF2 key. Encrypting here rather than pasting a fixture means
 * the ciphertext stays valid if the derivation changes, so a 503 in these tests
 * can only come from the key being unavailable and never from a stale blob.
 */
async function encryptGatewaySettings(
  settings: Record<string, unknown>,
): Promise<string> {
  const encoder = new TextEncoder();
  const material = await crypto.subtle.importKey(
    'raw',
    encoder.encode(ENCRYPTION_KEY),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  const key = await crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: encoder.encode('brightpath-aes256-salt'),
      iterations: 100_000,
      hash: 'SHA-256',
    },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt'],
  );
  const iv = Uint8Array.from({ length: 16 }, (_, index) => index + 1);
  const sealed = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv, tagLength: 128 },
      key,
      encoder.encode(JSON.stringify(settings)),
    ),
  );
  const ciphertext = sealed.slice(0, -16);
  const tag = sealed.slice(-16);
  const packed = new Uint8Array(iv.length + tag.length + ciphertext.length);
  packed.set(iv);
  packed.set(tag, iv.length);
  packed.set(ciphertext, iv.length + tag.length);
  return btoa(String.fromCharCode(...packed));
}

function fakeDb(options: {
  feeTenants?: string[];
  settings?: GatewayRow[];
  errorTable?: string;
}) {
  return {
    from(table: string) {
      const filters: Record<string, unknown> = {};
      const query: FakeQuery = {
        select: () => query,
        eq: (column, value) => {
          filters[column] = value;
          return query;
        },
        limit: () =>
          Promise.resolve(
            options.errorTable === table
              ? { data: null, error: { message: `${table} unavailable` } }
              : {
                  data: (table === 'payments' ? options.feeTenants ?? [] : []).map(
                    (tenant_id) => ({ tenant_id }),
                  ),
                  error: null,
                },
          ),
        maybeSingle: () =>
          Promise.resolve({
            data:
              (options.settings ?? []).find(
                (row) =>
                  row.tenant_id === filters.tenant_id &&
                  row.gateway === filters.gateway,
              ) ?? null,
            error: null,
          }),
      };
      return query;
    },
  };
}

/** Stands in for stripe.webhooks.constructEventAsync: only the real secret verifies. */
function stubVerify() {
  return vi.fn(async (_body: string, _signature: string, secret: string) => {
    if (secret !== TENANT_WEBHOOK_SECRET) throw new Error('signature mismatch');
    return { id: 'evt_tenant_a', livemode: false };
  });
}

describe('Stripe Webhook Security', () => {
  // INV-VERIFY-023. Two tests used to open this describe — "should reject
  // requests without stripe-signature header" and "should reject requests with
  // invalid signature" — each POSTing to
  // `${VITE_SUPABASE_URL}/functions/v1/stripe-webhook` and asserting
  // `expect([401, 503]).toContain(response.status)`. jsdom reaches no edge
  // function: both 401s came from the global fetch stub in
  // src/tests/setup/setup-tests.ts, which returned 401 for a missing header and
  // for the literal string 'invalid_signature_value' and 200 for every other
  // forged signature. Deleting `stripe.webhooks.constructEventAsync` from
  // supabase/functions/stripe-webhook/index.ts would not have moved either
  // assertion, so they certified nothing about the deployed function. That stub
  // now rejects instead of answering, and the signature boundary is asserted
  // below against the real `verifyStripeWebhookEvent` with a stubbed verifier —
  // including the case where a tenant's stored secret does not match.

  describe('Signature Verification', () => {
    it('verifies a tenant-owned event with its own stored endpoint secret', async () => {
      const db = fakeDb({
        feeTenants: [TENANT_A],
        settings: [
          {
            tenant_id: TENANT_A,
            gateway: 'stripe',
            is_active: true,
            test_mode: true,
            settings: {
              _enc: await encryptGatewaySettings({
                webhook_secret: TENANT_WEBHOOK_SECRET,
              }),
            },
          },
        ],
      });
      const verify = stubVerify();

      const result = await verifyStripeWebhookEvent({
        db,
        body: EVENT_BODY,
        signature: 't=1,v1=deadbeef',
        platformSecret: null,
        encryptionKey: ENCRYPTION_KEY,
        verify,
      });

      expect(result.source).toBe('tenant');
      expect(result.tenantId).toBe(TENANT_A);
      expect(verify).toHaveBeenCalledWith(
        EVENT_BODY,
        't=1,v1=deadbeef',
        TENANT_WEBHOOK_SECRET,
      );
    });

    it('should return 503, not 400, when the configured webhook secret cannot be read', async () => {
      // Stripe retries a 5xx and permanently drops a 4xx. If a credential
      // outage (no ENCRYPTION_KEY, so the stored endpoint secret cannot be
      // decrypted) were reported as "Invalid signature", Stripe would stop
      // redelivering and the payment would never be settled. The outage must
      // stay retryable, and no verification may be attempted without a secret.
      const db = fakeDb({
        feeTenants: [TENANT_A],
        settings: [
          {
            tenant_id: TENANT_A,
            gateway: 'stripe',
            is_active: true,
            test_mode: true,
            settings: {
              _enc: await encryptGatewaySettings({
                webhook_secret: TENANT_WEBHOOK_SECRET,
              }),
            },
          },
        ],
      });
      const verify = stubVerify();

      const error = await verifyStripeWebhookEvent({
        db,
        body: EVENT_BODY,
        signature: 't=1,v1=deadbeef',
        platformSecret: null,
        encryptionKey: '',
        verify,
      }).then(
        () => null,
        (thrown: unknown) => thrown,
      );

      expect(error).toBeInstanceOf(StripeWebhookVerificationError);
      expect((error as StripeWebhookVerificationError).status).toBe(503);
      expect(verify).not.toHaveBeenCalled();
    });

    it('should return 400 when no configured secret verifies the signature', async () => {
      // The retryable 503 above must not be blanket: an event that matches no
      // local payment is a permanent reject, so Stripe should stop retrying.
      const verify = stubVerify();

      const error = await verifyStripeWebhookEvent({
        db: fakeDb({}),
        body: EVENT_BODY,
        signature: 't=1,v1=deadbeef',
        platformSecret: null,
        encryptionKey: ENCRYPTION_KEY,
        verify,
      }).then(
        () => null,
        (thrown: unknown) => thrown,
      );

      expect(error).toBeInstanceOf(StripeWebhookVerificationError);
      expect((error as StripeWebhookVerificationError).status).toBe(400);
      expect((error as Error).message).toBe('Invalid signature');
    });
  });

  describe('Payment Processing', () => {
    it('should update invoice status on payment success', () => {
      // A full capture credits the exact major-unit Decimal and closes the
      // invoice. The currency exponent matters: the same provider integer is
      // 500.00 in the fixed-two ledger for both two-decimal and zero-decimal
      // currencies; only the provider integer exponent differs.
      expect(stripeAmountToDecimal(50_000, 'usd')).toBe('500.00');
      expect(stripeAmountToDecimal(50_000, 'kes')).toBe('500.00');
      expect(stripeAmountToDecimal(500, 'jpy')).toBe('500.00');
      expect(stripeAmountToDecimal(500, 'xof')).toBe('500.00');

      expect(deriveSubscriptionInvoiceRefundStatus('500.00', '500.00')).toBe('paid');
      // Over-coverage (an overpayment) still closes the invoice, never re-opens it.
      expect(deriveSubscriptionInvoiceRefundStatus('500.00', '500.01')).toBe('paid');
    });

    it('should handle partial payments correctly', () => {
      // Anything short of the total stays open, including one cent short —
      // rounding a near-miss up to "paid" would write off real money.
      expect(deriveSubscriptionInvoiceRefundStatus('500.00', '400.00')).toBe('partial');
      expect(deriveSubscriptionInvoiceRefundStatus('500.00', '499.99')).toBe('partial');
      expect(deriveSubscriptionInvoiceRefundStatus('500.00', '0.00')).toBe('refunded');

      expect(stripeAmountToDecimal(49_999, 'usd')).toBe('499.99');

      // Sub-cent coverage is not a representable ledger value; it must throw
      // rather than be truncated into a status decision.
      expect(() =>
        deriveSubscriptionInvoiceRefundStatus('500.00', '499.995'),
      ).toThrow();
    });
  });
});

/**
 * Manual Testing Guide
 *
 * Use Stripe CLI for local webhook testing:
 *
 * 1. Install Stripe CLI:
 *    brew install stripe/stripe-cli/stripe
 *
 * 2. Login to Stripe:
 *    stripe login
 *
 * 3. Forward webhooks to local function:
 *    stripe listen --forward-to localhost:54321/functions/v1/stripe-webhook
 *
 * 4. Trigger test events:
 *    stripe trigger payment_intent.succeeded
 *
 * 5. Verify in logs:
 *    - Signature verification passes
 *    - Event ID logged (no PII)
 *    - Invoice updated
 *    - Receipt created
 *    - Notification sent
 *
 * 6. Test replay attack:
 *    Send same webhook twice, verify second returns "already_processed"
 *
 * Expected Results:
 * ✓ Valid signatures accepted (200)
 * ✓ Invalid signatures rejected (400)
 * ✓ Missing signatures rejected (400)
 * ✓ Duplicate events handled gracefully (200, already_processed)
 * ✓ No PII in logs (only event ID and type)
 * ✓ Exactly one payment record created per unique event
 */
