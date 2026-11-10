/**
 * BPB-RESEARCH-SUPERVISION FR-009 / FR-010 / US-77.5 - draft bytes and data partition.
 *
 * Pure verdicts for thesis drafts. A draft is an immutable, content-addressed
 * object with a quarantine state (pending_scan, usable, quarantined, rejected),
 * an explicit classification and a retention period. Only a USABLE draft yields
 * an object capability, and that capability is exact (object, version, digest,
 * purpose) and short-lived; the ttl is required input with no default. A draft
 * is never deleted: a superseded or rejected draft stays in the lineage.
 *
 * Purpose partition: draft_access and participant_data are separate grants.
 * A draft grant never satisfies a participant-data request (FR-010, SC-006).
 *
 * Spec: features/feature-77-research-supervision.md FR-009, FR-010, US-77.5 and
 * feature 73 (quarantine-first file lifecycle, reused, not re-implemented).
 */

export const DRAFT_QUARANTINE_STATES = [
  'pending_scan',
  'usable',
  'quarantined',
  'rejected',
] as const;
export type DraftQuarantineState = (typeof DRAFT_QUARANTINE_STATES)[number];

/** Module-private: callers reach the closed vocabulary through quarantineStateOf. */
function isDraftQuarantineState(value: string): value is DraftQuarantineState {
  return (DRAFT_QUARANTINE_STATES as readonly string[]).includes(value);
}

/**
 * Reads a stored quarantine state. A value outside the closed vocabulary is not
 * usable, so it maps to 'quarantined' (fail closed): it can never open a draft.
 */
export function quarantineStateOf(stored: string): DraftQuarantineState {
  return isDraftQuarantineState(stored) ? stored : 'quarantined';
}

export const DRAFT_CLASSIFICATIONS = ['confidential', 'ip_restricted'] as const;
export type DraftClassification = (typeof DRAFT_CLASSIFICATIONS)[number];

export type ResearchDataPurpose = 'draft_access' | 'participant_data';

export interface DraftObject {
  readonly objectId: string;
  readonly projectId: string;
  readonly version: number;
  readonly parentVersion: number | null;
  readonly contentDigest: string;
  readonly quarantineState: DraftQuarantineState;
  /** Null means not classified: refuse, never default. */
  readonly classification: DraftClassification | null;
  /** Null means no retention decided: refuse, never default. */
  readonly retentionDays: number | null;
}

export interface PurposeGrant {
  readonly purpose: ResearchDataPurpose;
  readonly projectId: string;
  readonly holderId: string;
  readonly active: boolean;
}

export type DraftAccessVerdict =
  | { readonly allowed: true }
  | {
      readonly allowed: false;
      readonly code: 'AUTHORITY_MISSING' | 'DRAFT_NOT_USABLE';
      readonly pendingDecision: string | null;
    };

/** The one purpose check: a grant counts only for its own purpose and project. */
export function hasPurposeGrant(
  grants: readonly PurposeGrant[],
  holderId: string,
  projectId: string,
  purpose: ResearchDataPurpose,
): boolean {
  return grants.some(
    (grant) =>
      grant.active &&
      grant.holderId === holderId &&
      grant.projectId === projectId &&
      grant.purpose === purpose,
  );
}

/**
 * Decides a read of a draft or of participant data. The purpose partition is
 * applied first: participant data never opens from a draft grant.
 */
export function evaluateDraftAccess(
  draft: DraftObject,
  grants: readonly PurposeGrant[],
  holderId: string,
  purpose: ResearchDataPurpose,
): DraftAccessVerdict {
  if (!hasPurposeGrant(grants, holderId, draft.projectId, purpose)) {
    return {
      allowed: false,
      code: 'AUTHORITY_MISSING',
      pendingDecision:
        purpose === 'participant_data'
          ? 'participant data access grant'
          : 'draft access grant',
    };
  }
  if (purpose === 'participant_data') {
    // Participant data is never a draft object; a draft grant cannot reach it.
    return {
      allowed: false,
      code: 'AUTHORITY_MISSING',
      pendingDecision: 'participant data access grant',
    };
  }
  if (draft.quarantineState !== 'usable') {
    return { allowed: false, code: 'DRAFT_NOT_USABLE', pendingDecision: null };
  }
  return { allowed: true };
}

export interface ObjectCapability {
  readonly objectId: string;
  readonly version: number;
  readonly contentDigest: string;
  readonly purpose: 'draft_access';
  readonly expiresAt: number;
}

/** Issues an exact, short-lived capability for a usable draft; refuses without an explicit ttl or classification. */
export function issueDraftCapability(
  draft: DraftObject,
  ttlSeconds: number | null,
  now: number,
): ObjectCapability | null {
  if (draft.quarantineState !== 'usable') return null;
  if (draft.classification === null || draft.retentionDays === null)
    return null;
  if (ttlSeconds === null || !Number.isInteger(ttlSeconds) || ttlSeconds < 1)
    return null;
  return {
    objectId: draft.objectId,
    version: draft.version,
    contentDigest: draft.contentDigest,
    purpose: 'draft_access',
    expiresAt: now + ttlSeconds * 1000,
  };
}

/**
 * Appends a revision to the lineage. The new version must extend the current
 * latest version, and every prior version is kept (superseded or rejected drafts
 * stay retrievable). Returns a new array.
 */
export function appendDraftRevision(
  lineage: readonly DraftObject[],
  revision: DraftObject,
):
  | { readonly ok: true; readonly lineage: readonly DraftObject[] }
  | { readonly ok: false; readonly code: 'VERSION_CONFLICT' } {
  const latest =
    lineage.length === 0
      ? null
      : Math.max(...lineage.map((draft) => draft.version));
  if (revision.parentVersion !== latest)
    return { ok: false, code: 'VERSION_CONFLICT' };
  if (revision.version !== (latest ?? 0) + 1)
    return { ok: false, code: 'VERSION_CONFLICT' };
  return {
    ok: true,
    lineage: Object.freeze([...lineage, Object.freeze({ ...revision })]),
  };
}
