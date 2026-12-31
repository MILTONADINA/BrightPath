/**
 * Feature 42 FR-002 / FR-009 / FR-014: portal step-up in BFF mode goes
 * through the NestJS elevation ceremony
 * (`POST /api/v1/auth/web-session/elevate`, ElevationCeremonyController,
 * WebCeremonyElevateDto: purpose + current password + factor_ref + TOTP code),
 * never through browser provider Auth.
 *
 * - cookie + session-bound `x-bp-csrf` only; no Authorization header;
 * - no request without an in-memory CSRF proof (fail closed locally);
 * - never retried: a TOTP step is single use, and an ambiguous outcome is
 *   reported, not replayed;
 * - the response is reduced to `{ purpose, expiresAt }`.
 */
import { getCsrfProof } from './csrf-proof';
import {
  bffRequest,
  rederiveCeremonyCsrf,
  unavailableReasonFor,
  type FetchLike,
} from './bff-session-http';

/** Mirrors ELEVATION_PURPOSES in backend session-elevation.policy.ts. */
export const BFF_ELEVATION_PURPOSES = [
  'ROLE_GRANT',
  'FACTOR_CHANGE',
  'TENANT_LIFECYCLE',
  // The second factor of this session for a school duty (INV-AUTHZ-610).
  'SCHOOL_DUTY',
  'PLATFORM_ROLE_GRANT',
  'PLATFORM_TENANT_LIFECYCLE',
  // ADR-007 Amendment 4: the backend also requires the bound operation's
  // idempotency_key and evidence_digest for this purpose (ruling R1); no
  // portal screen sends a binding for it yet, so a portal step-up for it is
  // refused there. Tenant provisioning sends its binding (see
  // provisioning-step-up-binding.ts).
  'PLATFORM_RELEASE_CONTROL',
] as const;
export type BffElevationPurpose = (typeof BFF_ELEVATION_PURPOSES)[number];

/**
 * ADR-007 Amendment 4 points 6 and 7: the ONE operation a step-up authorizes,
 * as the digests the backend recomputes from that operation's own request.
 */
export interface BffElevationBinding {
  idempotencyKey: string;
  evidenceDigest: string;
}

const BOUND_DIGEST = /^sha256:[0-9a-f]{64}$/;

export function isBffElevationBinding(value: unknown): value is BffElevationBinding {
  if (typeof value !== 'object' || value === null) return false;
  const { idempotencyKey, evidenceDigest } = value as Partial<BffElevationBinding>;
  return (
    typeof idempotencyKey === 'string' &&
    BOUND_DIGEST.test(idempotencyKey) &&
    typeof evidenceDigest === 'string' &&
    BOUND_DIGEST.test(evidenceDigest)
  );
}

export interface BffElevationInput {
  purpose: BffElevationPurpose;
  password: string;
  /** Opaque reference of the active TOTP factor. */
  factorRef: string;
  /** Six-digit TOTP code. */
  code: string;
  /** The bound operation, for a purpose whose step-up authorizes exactly one. */
  binding?: BffElevationBinding;
}

export type BffElevationOutcome =
  | { kind: 'elevated'; purpose: BffElevationPurpose; expiresAt: string }
  | { kind: 'invalid' }
  | { kind: 'denied' }
  | { kind: 'rate_limited' }
  | { kind: 'unavailable' };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isBffElevationInput(
  value: Partial<BffElevationInput> | undefined
): value is BffElevationInput {
  return (
    !!value &&
    (BFF_ELEVATION_PURPOSES as readonly unknown[]).includes(value.purpose) &&
    typeof value.password === 'string' &&
    value.password.length >= 1 &&
    value.password.length <= 1024 &&
    typeof value.factorRef === 'string' &&
    UUID.test(value.factorRef) &&
    typeof value.code === 'string' &&
    /^[0-9]{6}$/.test(value.code) &&
    (value.binding === undefined || isBffElevationBinding(value.binding))
  );
}

const defaultFetch: FetchLike = (input, init) => globalThis.fetch(input, init);

export async function elevateBffSession(
  input: BffElevationInput,
  fetcher: FetchLike = defaultFetch
): Promise<BffElevationOutcome> {
  if (!isBffElevationInput(input)) return { kind: 'invalid' };
  if (getCsrfProof() === null) return { kind: 'denied' };
  let result = await bffRequest(fetcher, {
    method: 'POST',
    path: '/elevate',
    csrf: true,
    body: {
      purpose: input.purpose,
      password: input.password,
      factor_ref: input.factorRef,
      code: input.code,
      ...(input.binding
        ? {
            idempotency_key: input.binding.idempotencyKey,
            evidence_digest: input.binding.evidenceDigest,
          }
        : {}),
    },
  });
  if (result.status === 200) {
    const body = result.body as { purpose?: unknown; expires_at?: unknown } | null;
    const expiresAt = typeof body?.expires_at === 'string' ? body.expires_at : '';
    if (body?.purpose === input.purpose && Number.isFinite(Date.parse(expiresAt))) {
      const failure = await rederiveCeremonyCsrf(fetcher);
      if (!failure) return { kind: 'elevated', purpose: input.purpose, expiresAt };
      result = failure;
    } else return { kind: 'denied' };
  }
  if (result.status === 429) return { kind: 'rate_limited' };
  if (unavailableReasonFor(result.status) !== null) return { kind: 'unavailable' };
  return { kind: 'denied' };
}
