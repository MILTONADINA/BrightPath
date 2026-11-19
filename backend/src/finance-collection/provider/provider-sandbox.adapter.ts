import { createHmac, timingSafeEqual } from 'node:crypto';
import type {
  ProviderAdapter,
  ProviderCallbackVerification,
  ProviderInitiationOutcome,
  ProviderInitiationRequest,
} from './provider-adapter.interface';
import type { ProviderOperationAdmission } from './provider-admission.register';

/**
 * Sandbox adapter: HMAC-SHA256 over `<timestamp>.<raw body bytes>` with a
 * replay window. It never talks to a network and holds no live key; the key
 * is supplied by the sandbox harness that constructs it. It is not wired into
 * any module by default. Initiation outcomes are scripted by the harness.
 */
export const SANDBOX_SIGNATURE_HEADER = 'x-sandbox-signature';
export const SANDBOX_TIMESTAMP_HEADER = 'x-sandbox-timestamp';
const WINDOW_SECONDS = 300;
const MAX_FIELD = 200;

function header(
  headers: Readonly<Record<string, string | string[] | undefined>>,
  name: string,
): string | undefined {
  const v = headers[name];
  return Array.isArray(v) ? v[0] : v;
}

function boundedString(v: unknown): string | null {
  return typeof v === 'string' && v.length > 0 && v.length <= MAX_FIELD
    ? v
    : null;
}

export class SandboxProviderAdapter implements ProviderAdapter {
  readonly mode = 'sandbox' as const;
  readonly callback_scheme = 'hmac_sha256_raw_body' as const;

  constructor(
    readonly adapter_id: string,
    private readonly signingKey: Buffer,
    private readonly script: (
      req: ProviderInitiationRequest,
    ) => Promise<ProviderInitiationOutcome>,
    private readonly now: () => number = () => Date.now(),
  ) {}

  verifyCallback(
    rawBody: Buffer,
    headers: Readonly<Record<string, string | string[] | undefined>>,
    _admission: ProviderOperationAdmission,
  ): ProviderCallbackVerification {
    const signature = header(headers, SANDBOX_SIGNATURE_HEADER);
    const timestamp = header(headers, SANDBOX_TIMESTAMP_HEADER);
    if (!signature || !timestamp || !/^\d{1,12}$/.test(timestamp)) {
      return { verified: false, reason_class: 'malformed' };
    }
    const skew = Math.abs(this.now() / 1000 - Number(timestamp)); // justified: epoch-seconds timestamp for the replay window
    if (skew > WINDOW_SECONDS) {
      return { verified: false, reason_class: 'timestamp_out_of_window' };
    }
    const expected = createHmac('sha256', this.signingKey)
      .update(Buffer.concat([Buffer.from(`${timestamp}.`), rawBody]))
      .digest();
    const given = /^[0-9a-f]{64}$/.test(signature)
      ? Buffer.from(signature, 'hex')
      : Buffer.alloc(0);
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
      return { verified: false, reason_class: 'signature_invalid' };
    }
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(rawBody.toString('utf8')) as Record<string, unknown>;
    } catch {
      return { verified: false, reason_class: 'malformed' };
    }
    const eventId = boundedString(parsed.event_id);
    const account = boundedString(parsed.account_ref);
    const status = parsed.status;
    if (
      !eventId ||
      !account ||
      (status !== 'succeeded' && status !== 'failed' && status !== 'pending')
    ) {
      return { verified: false, reason_class: 'malformed' };
    }
    return {
      verified: true,
      event: {
        provider_event_id: eventId,
        account_ref: account,
        merchant_reference: boundedString(parsed.merchant_reference),
        provider_reference: boundedString(parsed.provider_reference),
        status,
        amount: boundedString(parsed.amount),
        currency: boundedString(parsed.currency),
      },
    };
  }

  initiate(req: ProviderInitiationRequest): Promise<ProviderInitiationOutcome> {
    return this.script(req);
  }
}
