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

/**
 * What a verifier sees first: the exact raw bytes and the headers, nothing parsed
 * (features/feature-55 API Requirements: "the raw callback body, which is verified
 * before parsing").
 */
export interface ProviderCallbackInput {
  rawBody: Buffer;
  headers: Readonly<Record<string, string | string[] | undefined>>;
}

export interface CommProviderStatusVerifier {
  readonly provider: string;
  /** True only when this provider sends authenticated delivery reports. */
  readonly supportsDeliveryReports: boolean;
  /** True only when the signature over the exact raw bytes verifies. Never parses. */
  verifySignature(input: ProviderCallbackInput): Promise<boolean>;
  /**
   * Account provenance and mapping of a body parsed and validated only AFTER
   * verifySignature returned true; null when the account is not this verifier's.
   */
  attribute(body: CommProviderCallbackBodyDto): VerifiedProviderStatus | null;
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

  verifySignature(input: ProviderCallbackInput): Promise<boolean> {
    const signature = header(input.headers, SANDBOX_SIGNATURE_HEADER);
    if (!signature || !/^[0-9a-f]{64}$/.test(signature)) {
      return Promise.resolve(false);
    }
    const expected = createHmac('sha256', this.secret)
      .update(input.rawBody)
      .digest();
    const given = Buffer.from(signature, 'hex');
    return Promise.resolve(
      given.length === expected.length && timingSafeEqual(given, expected),
    );
  }

  attribute(body: CommProviderCallbackBodyDto): VerifiedProviderStatus | null {
    if (body.account_ref !== this.accountRef) return null;
    return {
      provider: this.provider,
      accountRef: this.accountRef,
      eventRef: body.event_ref,
      providerReference: body.provider_reference ?? null,
      clientReference: body.client_reference ?? null,
      status: body.status,
      cost: body.cost ?? null,
      occurredAt: new Date(body.occurred_at),
    };
  }
}
