/**
 * BPA-SESSION-CUSTODY - single credential authority and credential channels
 * (FR-002, FR-003). Non-activating, pure.
 *
 * FR-002: exactly one session authority owns provider credentials per surface;
 * no second store may hold them; cookie plus Bearer is ambiguous.
 * FR-003: the native release profile and every Bearer-class operation stay
 * disabled until custody is accepted and proved; in FIRST_SCHOOL_PORTAL_V1
 * each user operation names the BFF_SESSION credential channel only
 * (ADR-007-A7).
 *
 * Spec: features/feature-34-session-custody.md (FR-002, FR-003).
 */

// ---------------------------------------------------------------- FR-002

export type CredentialPresentationKind =
  | 'none'
  | 'bff_session'
  | 'bearer'
  | 'ambiguous';

export interface CredentialPresentation {
  /** True when the portal session cookie is present (value never passed). */
  readonly hasSessionCookie: boolean;
  /** True when any non-empty Authorization header is present. */
  readonly hasAuthorizationHeader: boolean;
}

/** Cookie plus Bearer is ambiguous and must be rejected with no business effect. */
export function classifyCredentialPresentation(
  p: CredentialPresentation,
): CredentialPresentationKind {
  if (p.hasSessionCookie && p.hasAuthorizationHeader) return 'ambiguous';
  if (p.hasSessionCookie) return 'bff_session';
  if (p.hasAuthorizationHeader) return 'bearer';
  return 'none';
}

export type CredentialSurface = 'portal' | 'native';

/** Stores that may never hold provider credentials (FR-002 list). */
export const FORBIDDEN_CREDENTIAL_STORE_KINDS = [
  'shared_preferences',
  'sqlite',
  'log',
  'crash_report',
  'analytics',
  'url',
  'queued_mutation_body',
  'browser_storage',
] as const;

/** The one approved authority store per surface. */
export const APPROVED_CREDENTIAL_AUTHORITY: Readonly<
  Record<CredentialSurface, string>
> = {
  portal: 'bff_server_session',
  native: 'platform_secure_adapter',
};

export interface CredentialStoreDeclaration {
  readonly surface: CredentialSurface;
  /** Store kind, e.g. 'bff_server_session', 'shared_preferences'. */
  readonly kind: string;
  /** Code location that declares the store (path), never a value. */
  readonly location: string;
  readonly holdsProviderCredential: boolean;
}

export type CredentialStoreViolationReason =
  | 'forbidden_store'
  | 'unapproved_store'
  | 'second_authority';

export interface CredentialStoreViolation {
  readonly surface: CredentialSurface;
  readonly kind: string;
  readonly location: string;
  readonly reason: CredentialStoreViolationReason;
}

export interface CredentialAuthorityVerdict {
  readonly ok: boolean;
  readonly authorityCount: Readonly<Record<CredentialSurface, number>>;
  readonly violations: readonly CredentialStoreViolation[];
}

const FORBIDDEN = new Set<string>(FORBIDDEN_CREDENTIAL_STORE_KINDS);

export function evaluateCredentialAuthority(
  stores: readonly CredentialStoreDeclaration[],
): CredentialAuthorityVerdict {
  const violations: CredentialStoreViolation[] = [];
  const authorityCount: Record<CredentialSurface, number> = {
    portal: 0,
    native: 0,
  };
  for (const s of stores) {
    if (!s.holdsProviderCredential) continue;
    const base = { surface: s.surface, kind: s.kind, location: s.location };
    if (FORBIDDEN.has(s.kind)) {
      violations.push({ ...base, reason: 'forbidden_store' });
    } else if (s.kind !== APPROVED_CREDENTIAL_AUTHORITY[s.surface]) {
      violations.push({ ...base, reason: 'unapproved_store' });
    } else {
      authorityCount[s.surface] += 1;
      if (authorityCount[s.surface] > 1) {
        violations.push({ ...base, reason: 'second_authority' });
      }
    }
  }
  return { ok: violations.length === 0, authorityCount, violations };
}

// ---------------------------------------------------------------- FR-003

export const PORTAL_V1_PROFILE_ID = 'FIRST_SCHOOL_PORTAL_V1';
export const BFF_SESSION_CHANNEL = 'BFF_SESSION';
/** Channel names that carry a provider Bearer credential. */
export const BEARER_CLASS_CHANNELS = ['BEARER', 'NATIVE_BEARER'] as const;

export interface OperationChannelDeclaration {
  readonly operationId: string;
  readonly channels: readonly string[];
  readonly enabled: boolean;
}

export type ChannelViolationReason =
  | 'no_channel'
  | 'portal_v1_non_bff_channel'
  | 'bearer_before_custody_accepted'
  | 'native_release_before_custody_accepted'
  | 'native_row_enabled_before_custody_accepted';

export interface ChannelViolation {
  readonly subject: string;
  readonly reason: ChannelViolationReason;
}

export interface ReleaseRowDeclaration {
  readonly id: string;
  readonly kind: 'profile' | 'sdk';
  readonly native: boolean;
  readonly enabled: boolean;
}

export interface ChannelPolicyInput {
  readonly profileId: string;
  /** From verifyCustodyTrace(...).custodyAccepted. */
  readonly custodyAccepted: boolean;
  readonly nativeReleaseEnabled: boolean;
  readonly operations: readonly OperationChannelDeclaration[];
  readonly rows?: readonly ReleaseRowDeclaration[];
}

export interface ChannelPolicyVerdict {
  readonly ok: boolean;
  readonly violations: readonly ChannelViolation[];
}

const BEARER = new Set<string>(BEARER_CLASS_CHANNELS);

export function evaluateCredentialChannelPolicy(
  input: ChannelPolicyInput,
): ChannelPolicyVerdict {
  const violations: ChannelViolation[] = [];
  const blockNative = !input.custodyAccepted;
  if (input.nativeReleaseEnabled && blockNative) {
    violations.push({
      subject: input.profileId,
      reason: 'native_release_before_custody_accepted',
    });
  }
  for (const op of input.operations) {
    if (op.channels.length === 0) {
      violations.push({ subject: op.operationId, reason: 'no_channel' });
      continue;
    }
    const portalV1 = input.profileId === PORTAL_V1_PROFILE_ID;
    if (
      portalV1 &&
      (op.channels.length !== 1 || op.channels[0] !== BFF_SESSION_CHANNEL)
    ) {
      violations.push({
        subject: op.operationId,
        reason: 'portal_v1_non_bff_channel',
      });
    }
    if (op.enabled && blockNative && op.channels.some((c) => BEARER.has(c))) {
      violations.push({
        subject: op.operationId,
        reason: 'bearer_before_custody_accepted',
      });
    }
  }
  for (const row of input.rows ?? []) {
    if (row.native && row.enabled && blockNative) {
      violations.push({
        subject: row.id,
        reason: 'native_row_enabled_before_custody_accepted',
      });
    }
  }
  return { ok: violations.length === 0, violations };
}
