import { createHmac, timingSafeEqual } from 'crypto';
import type {
  CommProviderCallbackBodyDto,
  CommProviderStatusValue,
} from '../dto/comm-provider-callback.dto';

/**
 * features/feature-09 FR-013 (BP-COMMS-PROVIDER-CHANNEL-001, Security: callback
 * spoofing and replay). A provider status is trusted only after a verifier for that
 * named provider has checked its signature over the exact raw request bytes AND that
 * it is for an account the verifier holds (account provenance). No live provider is
 * enabled (OWNER-PROVIDER-001), so the default registry holds no verifier and every
 * callback is refused. Real provider verifiers implement this interface behind an
 * adapter; no live keys live in code.
 */

export const COMM_PROVIDER_STATUS_VERIFIERS = Symbol(
  'COMM_PROVIDER_STATUS_VERIFIERS',
);

export interface VerifiedProviderStatus {
  provider: string;
  accountRef: string;
  eventRef: string;
  providerReference: string | null;
  clientReference: string | null;
  status: CommProviderStatusValue;
  cost: string | null;
  occurredAt: Date;
}

export interface ProviderCallbackInput {
  rawBody: Buffer;
  headers: Readonly<Record<string, string | string[] | undefined>>;
  body: CommProviderCallbackBodyDto;
}

export interface CommProviderStatusVerifier {
  readonly provider: string;
  /** True only when this provider sends authenticated delivery reports. */
  readonly supportsDeliveryReports: boolean;
  /** The verified status, or null when the signature or account provenance fails. */
  verify(input: ProviderCallbackInput): Promise<VerifiedProviderStatus | null>;
}

export interface CommProviderStatusVerifierRegistry {
  forProvider(provider: string): CommProviderStatusVerifier | null;
}

/** The default: no provider is enabled, so no callback can be verified. */
export class NoConfiguredProviderStatusVerifiers implements CommProviderStatusVerifierRegistry {
  forProvider(): CommProviderStatusVerifier | null {
    return null;
  }
}

/** A registry over an explicit list of verifiers (tests, and a later profile). */
export class ListedProviderStatusVerifiers implements CommProviderStatusVerifierRegistry {
  constructor(
    private readonly verifiers: readonly CommProviderStatusVerifier[],
  ) {}

  forProvider(provider: string): CommProviderStatusVerifier | null {
    return this.verifiers.find((v) => v.provider === provider) ?? null;
  }
}

export const SANDBOX_SIGNATURE_HEADER = 'x-provider-signature';

function header(
  headers: ProviderCallbackInput['headers'],
  name: string,
): string | null {
  const value = headers[name];
  return typeof value === 'string' ? value : null;
}

/**
 * Sandbox verifier: HMAC-SHA256 over the raw body, hex in x-provider-signature, with a
 * secret injected by the caller (a test fixture or a sandbox account; never a live
 * key), for exactly one account. Comparison is constant time.
 */
export class SandboxHmacStatusVerifier implements CommProviderStatusVerifier {
  constructor(
    readonly provider: string,
    private readonly accountRef: string,
    private readonly secret: Buffer,
    readonly supportsDeliveryReports: boolean,
  ) {
    if (secret.length < 32) throw new Error('sandbox secret too short');
  }

  verify(input: ProviderCallbackInput): Promise<VerifiedProviderStatus | null> {
    const signature = header(input.headers, SANDBOX_SIGNATURE_HEADER);
    if (!signature || !/^[0-9a-f]{64}$/.test(signature)) {
      return Promise.resolve(null);
    }
    const expected = createHmac('sha256', this.secret)
      .update(input.rawBody)
      .digest();
    const given = Buffer.from(signature, 'hex');
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
      return Promise.resolve(null);
    }
    if (input.body.account_ref !== this.accountRef)
      return Promise.resolve(null);
    return Promise.resolve({
      provider: this.provider,
      accountRef: this.accountRef,
      eventRef: input.body.event_ref,
      providerReference: input.body.provider_reference ?? null,
      clientReference: input.body.client_reference ?? null,
      status: input.body.status,
      cost: input.body.cost ?? null,
      occurredAt: new Date(input.body.occurred_at),
    });
  }
}
