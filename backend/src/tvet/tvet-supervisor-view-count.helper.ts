/**
 * feature-92 FR-007 / FR-009 / FR-014 / US-92.7: which attestations count.
 *
 * A supervisor attestation counts only when it is bound to the exact current
 * entry version AND the signer held the staff supervisor assignment named in
 * its authority snapshot at the server time it was signed (the assignment is
 * re-read from the assignment history, never trusted from the snapshot). An
 * attestation by a supervisor whose authority had ended, by anyone not the
 * assignee, on an older version, or with no assignment reference is kept and
 * attributable but not counted. Pure: no clock, no I/O.
 */

export interface CountableAttestation {
  logbook_id: string;
  entry_version: number;
  signer_id: string;
  kind: string;
  server_received_at: Date;
  signer_authority_snapshot: unknown;
}

export interface CountableAssignment {
  id: string;
  kind: string;
  staff_user_id: string | null;
  valid_from: Date;
  valid_to: Date | null;
}

export interface EntryAttestationCount {
  counted_supervisor_attestations: number;
  uncounted_supervisor_attestations: number;
  learner_attested: boolean;
}

function snapshotAssignmentId(snapshot: unknown): string | null {
  if (!snapshot || typeof snapshot !== 'object') return null;
  const id = (snapshot as Record<string, unknown>).assignment_id;
  return typeof id === 'string' ? id : null;
}

/** The signer's assignment was in force at signing time. */
export function authorizedAtSigning(
  attestation: CountableAttestation,
  assignments: readonly CountableAssignment[],
): boolean {
  const assignmentId = snapshotAssignmentId(
    attestation.signer_authority_snapshot,
  );
  if (!assignmentId) return false;
  const signedAt = attestation.server_received_at.getTime();
  return assignments.some(
    (a) =>
      a.id === assignmentId &&
      a.kind === 'staff' &&
      a.staff_user_id === attestation.signer_id &&
      a.valid_from.getTime() <= signedAt &&
      (a.valid_to === null || signedAt < a.valid_to.getTime()),
  );
}

export function countEntryAttestations(
  entry: { id: string; entry_version: number },
  attestations: readonly CountableAttestation[],
  assignments: readonly CountableAssignment[],
): EntryAttestationCount {
  const result: EntryAttestationCount = {
    counted_supervisor_attestations: 0,
    uncounted_supervisor_attestations: 0,
    learner_attested: false,
  };
  for (const a of attestations) {
    if (a.logbook_id !== entry.id || a.entry_version !== entry.entry_version) {
      continue;
    }
    if (a.kind === 'learner') {
      result.learner_attested = true;
    } else if (a.kind === 'supervisor') {
      if (authorizedAtSigning(a, assignments)) {
        result.counted_supervisor_attestations += 1;
      } else {
        result.uncounted_supervisor_attestations += 1;
      }
    }
  }
  return result;
}
