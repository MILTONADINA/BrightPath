/**
 * INV-AUTHZ-032 — the release envelope's activation lock.
 *
 * This is a reviewed source constant, never configuration. While it is
 * locked, a release-restricted runtime refuses every non-probe operation
 * exactly as the pre-envelope containment did, before any control-plane work.
 * `scripts/check-release-authority-readiness.mjs` fails if it changes while
 * ADR-007 is `Proposed`. Opening it additionally requires the LB-10 owner
 * receipts, the durable fence and post-authentication selection, and their
 * adversarial evidence (docs/product/RELEASE_AUTHORITY_FIRST_SCHOOL_PLAN.md).
 */
export type ReleaseActivationLock =
  'LOCKED_PENDING_ADR_007_ACCEPTANCE' | 'OPEN_ADR_007_ACCEPTED';

export const RELEASE_ENVELOPE_ACTIVATION: ReleaseActivationLock =
  'LOCKED_PENDING_ADR_007_ACCEPTANCE';
