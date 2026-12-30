/**
 * Feature 40 FR-006 / FR-007 (BP-UX-DRAFT-FILE-001).
 *
 * Storage lifecycle: UPLOADING -> QUARANTINED -> SCANNED -> AUTHORIZED ->
 * ATTACHED (or REJECTED). Transfer progress never shows "attached" before
 * quarantine, scan and use authorization. Resume is offered only for a proven
 * protocol; none is proven today. A restart restores only an encrypted draft
 * whose partition (principal, tenant, school) and journey match the promise.
 *
 * FIRST_SCHOOL_PORTAL_V1: uploads are not enabled (OWNER-FILE-001) and no
 * portal draft custody is approved (O-27-2), so both answer a denial.
 */

export const UX_STORAGE_STATES = [
  'UPLOADING',
  'QUARANTINED',
  'SCANNED',
  'AUTHORIZED',
  'ATTACHED',
  'REJECTED',
] as const;
export type UxStorageState = (typeof UX_STORAGE_STATES)[number];

const NEXT: Readonly<Record<UxStorageState, readonly UxStorageState[]>> = {
  UPLOADING: ['QUARANTINED', 'REJECTED'],
  QUARANTINED: ['SCANNED', 'REJECTED'],
  SCANNED: ['AUTHORIZED', 'REJECTED'],
  AUTHORIZED: ['ATTACHED', 'REJECTED'],
  ATTACHED: [],
  REJECTED: [],
};

export function canTransition(
  from: UxStorageState,
  to: UxStorageState,
): boolean {
  return NEXT[from].includes(to);
}

/** The user-facing label key for a state; only ATTACHED says attached. */
export function storageStateLabelKey(state: UxStorageState): string {
  switch (state) {
    case 'UPLOADING':
      return 'files.state.uploading';
    case 'QUARANTINED':
    case 'SCANNED':
    case 'AUTHORIZED':
      return 'files.state.checking';
    case 'ATTACHED':
      return 'files.state.attached';
    case 'REJECTED':
      return 'files.state.rejected';
  }
}

/** Resume protocols with evidence. Empty until a protocol is proven. */
export const UX_PROVEN_RESUME_PROTOCOLS: readonly string[] = Object.freeze([]);

export function resumeOffered(protocol: string | null | undefined): boolean {
  return !!protocol && UX_PROVEN_RESUME_PROTOCOLS.includes(protocol);
}

/** Profiles that enable uploads. FIRST_SCHOOL_PORTAL_V1 is not one. */
export const UX_UPLOAD_PROFILES: readonly string[] = Object.freeze([]);

export function uploadsEnabled(profile: string): boolean {
  return UX_UPLOAD_PROFILES.includes(profile);
}

/** Journeys whose long draft is a promised, enabled behaviour, per profile. */
export const UX_DRAFT_JOURNEYS: Readonly<Record<string, readonly string[]>> =
  Object.freeze({
    FIRST_SCHOOL_PORTAL_V1: Object.freeze([]),
  });

export interface UxDraftPartition {
  principal_id: string;
  tenant_id: string;
  school_id: string;
}

export interface UxStoredDraft {
  journey_id: string;
  partition: UxDraftPartition;
  encrypted: boolean;
}

export type UxDraftRestoreVerdict =
  | { restore: true }
  | {
      restore: false;
      reason: 'not_promised' | 'not_encrypted' | 'other_partition';
    };

/** Restore only the promised encrypted draft for the same partition. */
export function draftRestoreVerdict(
  profile: string,
  draft: UxStoredDraft,
  current: UxDraftPartition,
): UxDraftRestoreVerdict {
  const promised = UX_DRAFT_JOURNEYS[profile] ?? [];
  if (!promised.includes(draft.journey_id))
    return { restore: false, reason: 'not_promised' };
  if (draft.encrypted !== true)
    return { restore: false, reason: 'not_encrypted' };
  const p = draft.partition;
  if (
    p.principal_id !== current.principal_id ||
    p.tenant_id !== current.tenant_id ||
    p.school_id !== current.school_id
  ) {
    return { restore: false, reason: 'other_partition' };
  }
  return { restore: true };
}
