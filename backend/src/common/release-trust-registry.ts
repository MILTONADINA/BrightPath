/**
 * Pinned authorized-key registry for release manifests (BP-RELEASE-TRUST-001,
 * features/feature-08-cohort-profiles.md FR-005, ADR-007 Proposed).
 *
 * The registry ships inside the signed artifact. It is never read from the
 * request, the database or runtime configuration, so a caller cannot widen it.
 *
 * It is EMPTY on purpose: TRUST-R1/TRUST-R2 and the boot-root and
 * release-approver keys are owner acts that have not been signed. With no key,
 * every manifest is denied (`KEY_UNKNOWN`) and bootstrap loads this registry
 * without needing any business profile (BP-BLUEPRINT-0384-R02-AC-001).
 */

export type ReleaseSignerRole =
  | 'release_approver'
  | 'promoter'
  | 'emergency_suspend'
  | 'emergency_disable'
  | 'build_attester';

/** Protected action whose quorum a signature set must satisfy. */
export type ReleaseQuorumAction =
  'ADMIT' | 'ACTIVATE' | 'SUSPEND' | 'REVOKE' | 'ROLLBACK';

export interface ReleaseTrustedKey {
  readonly key_id: string;
  readonly algorithm: 'ed25519';
  /** SPKI PEM public key. Public material only; private keys live on tokens/KMS. */
  readonly public_key_pem: string;
  readonly roles: readonly ReleaseSignerRole[];
  /** ISO-8601 instants; the key is valid only inside [valid_from, valid_until). */
  readonly valid_from: string;
  readonly valid_until: string;
  /** Compromise/loss: any instant at or after this denies the key. */
  readonly revoked_at: string | null;
}

export interface ReleaseQuorumRule {
  readonly role: ReleaseSignerRole;
  readonly threshold: number;
}

export interface ReleaseTrustRegistry {
  readonly registry_version: number;
  readonly keys: readonly ReleaseTrustedKey[];
  readonly quorum: Readonly<Record<ReleaseQuorumAction, ReleaseQuorumRule>>;
}

export const PINNED_RELEASE_TRUST_REGISTRY: ReleaseTrustRegistry =
  Object.freeze({
    registry_version: 0,
    keys: Object.freeze([]) as readonly ReleaseTrustedKey[],
    quorum: Object.freeze<Record<ReleaseQuorumAction, ReleaseQuorumRule>>({
      ADMIT: { role: 'release_approver', threshold: 1 },
      ACTIVATE: { role: 'promoter', threshold: 1 },
      SUSPEND: { role: 'emergency_suspend', threshold: 1 },
      REVOKE: { role: 'emergency_disable', threshold: 1 },
      ROLLBACK: { role: 'emergency_disable', threshold: 1 },
    }),
  });

/** Injection token so tests can supply a fixture registry; production uses the pinned one. */
export const RELEASE_TRUST_REGISTRY = Symbol('RELEASE_TRUST_REGISTRY');
