import type { ReleaseQuorumAction } from '../common/release-trust-registry';
import type { ManifestState } from './dto/cohort-profiles-release.dto';

/**
 * Manifest state machine (feature 08 FR-005, ADR-007 roles). Each permitted
 * edge names the quorum action whose signer role must sign it; anything else
 * is not permitted. History is append-only; no edge deletes or rewrites.
 */
const EDGES: Record<string, ReleaseQuorumAction> = {
  'ADMITTED->ACTIVE': 'ACTIVATE',
  'SUSPENDED->ACTIVE': 'ACTIVATE',
  'ACTIVE->SUSPENDED': 'SUSPEND',
  'ADMITTED->REVOKED': 'REVOKE',
  'ACTIVE->REVOKED': 'REVOKE',
  'SUSPENDED->REVOKED': 'REVOKE',
};

export function transitionAction(
  from: ManifestState,
  to: ManifestState,
): ReleaseQuorumAction | null {
  return EDGES[`${from}->${to}`] ?? null;
}

/** Exact bytes the transition signers sign. */
export function transitionPayload(
  manifestDigest: string,
  from: string,
  to: string,
  intentId: string,
): string {
  return `${manifestDigest}:${from}->${to}:${intentId}`;
}
