/**
 * Pure policy for FR-006 (link), FR-007 (unlink) and FR-008 (repair split).
 * No input carries an email: mailbox equality is never evidence that two
 * provider subjects are one person (BP-BLUEPRINT-0115, 0453), so it cannot
 * be used to link or merge.
 */
export type PolicyResult<R extends string> =
  { ok: true } | { ok: false; reason: R };

export interface LinkFacts {
  principalId: string;
  /** Principal that already holds this provider subject, if any. */
  subjectHeldBy: string | null;
  /** True only when the provider verified a fresh single-use proof. */
  freshProofVerified: boolean;
}

export function decideLink(
  f: LinkFacts,
): PolicyResult<'PROOF_REQUIRED' | 'ALREADY_LINKED' | 'COLLISION'> {
  if (!f.freshProofVerified) return { ok: false, reason: 'PROOF_REQUIRED' };
  if (f.subjectHeldBy === f.principalId)
    return { ok: false, reason: 'ALREADY_LINKED' };
  // Held by another principal: a conflict for review, never a merge.
  if (f.subjectHeldBy !== null) return { ok: false, reason: 'COLLISION' };
  return { ok: true };
}

export interface ActiveLink {
  id: string;
  principalId: string;
}

export interface UnlinkFacts {
  actorPrincipalId: string;
  target: ActiveLink | null;
  /** All active links of the actor principal (each is an authentication factor). */
  actorActiveLinks: readonly ActiveLink[];
}

export function decideUnlink(
  f: UnlinkFacts,
): PolicyResult<'NOT_FOUND' | 'NOT_OWNER' | 'LAST_FACTOR'> {
  if (!f.target) return { ok: false, reason: 'NOT_FOUND' };
  // Another person's identity is never detached; answer as not found.
  if (f.target.principalId !== f.actorPrincipalId) {
    return { ok: false, reason: 'NOT_OWNER' };
  }
  const remaining = f.actorActiveLinks.filter((l) => l.id !== f.target?.id);
  if (remaining.length === 0) return { ok: false, reason: 'LAST_FACTOR' };
  return { ok: true };
}

export interface RecordMove {
  recordType: string;
  recordId: string;
  /** Settled history (money, grades, official records) is never moved silently. */
  settled: boolean;
  /** Explicit reviewer confirmation for a settled record. */
  settledReassignmentApproved?: boolean;
}

export interface SplitFacts {
  sourcePrincipalId: string;
  evidenceRefs: readonly string[];
  moves: readonly RecordMove[];
  reviewerPrincipalId: string;
}

export function decideSplit(
  f: SplitFacts,
): PolicyResult<
  | 'EVIDENCE_REQUIRED'
  | 'EMPTY_PLAN'
  | 'DUPLICATE_RECORD'
  | 'SETTLED_HISTORY'
  | 'SELF_REVIEW'
> {
  if (f.evidenceRefs.length === 0)
    return { ok: false, reason: 'EVIDENCE_REQUIRED' };
  if (f.moves.length === 0) return { ok: false, reason: 'EMPTY_PLAN' };
  if (f.reviewerPrincipalId === f.sourcePrincipalId) {
    return { ok: false, reason: 'SELF_REVIEW' };
  }
  const seen = new Set<string>();
  for (const m of f.moves) {
    const key = `${m.recordType}:${m.recordId}`;
    if (seen.has(key)) return { ok: false, reason: 'DUPLICATE_RECORD' };
    seen.add(key);
    if (m.settled && m.settledReassignmentApproved !== true) {
      return { ok: false, reason: 'SETTLED_HISTORY' };
    }
  }
  return { ok: true };
}
