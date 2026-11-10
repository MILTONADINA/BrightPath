/**
 * BPB-RESEARCH-SUPERVISION FR-005 / FR-006 / US-77.3 - reasoned proposal review.
 *
 * Pure verdicts for a panel decision on one EXACT proposal version. Decisions:
 * approve, require_revision, reject, refer_for_ethics. Denials, each a distinct
 * code: wrong or lapsed panel authority, a stale version, an undisclosed conflict,
 * and a refusal or revision without reasons. Feedback is released only to an
 * audience the decision names as authorised, with minimum disclosure (internal
 * notes never leave). A refusal carries reasons and an appeal state. A panel
 * decision, including a correction or an appeal, never implies permission to
 * collect data: that is a separate ethics authority (FR-002).
 *
 * Spec: features/feature-77-research-supervision.md FR-005, FR-006, US-77.3.
 */

export const PANEL_DECISIONS = [
  'approve',
  'require_revision',
  'reject',
  'refer_for_ethics',
] as const;
export type PanelDecision = (typeof PANEL_DECISIONS)[number];

export const FEEDBACK_AUDIENCES = [
  'student_self',
  'supervisor_assigned',
  'registrar_scope',
] as const;
export type FeedbackAudience = (typeof FEEDBACK_AUDIENCES)[number];

export interface PanelDecisionInput {
  readonly decision: PanelDecision;
  readonly projectId: string;
  readonly examinedVersion: number;
  readonly currentVersion: number;
  readonly panelMemberId: string;
  readonly panelAuthorityActive: boolean;
  readonly panelAuthorityProjectId: string;
  readonly reasons: readonly string[];
  /** Relationships the panel member declared (recusal basis). */
  readonly declaredConflictPersonIds: readonly string[];
  /** Relationships the data shows; any not declared is an undisclosed conflict. */
  readonly detectedRelatedPersonIds: readonly string[];
  readonly studentId: string;
  readonly supervisorId: string;
}

export type PanelDecisionVerdict =
  | { readonly ok: true; readonly appealState: 'open' | 'not_applicable' }
  | {
      readonly ok: false;
      readonly code:
        | 'AUTHORITY_MISSING'
        | 'VERSION_CONFLICT'
        | 'CONFLICT_OF_INTEREST'
        | 'REASON_REQUIRED';
    };

/** Decides a panel action on one exact version. Refusals and revisions are reasoned and appealable. */
export function evaluatePanelDecision(
  input: PanelDecisionInput,
): PanelDecisionVerdict {
  if (
    !input.panelAuthorityActive ||
    input.panelAuthorityProjectId !== input.projectId
  ) {
    return { ok: false, code: 'AUTHORITY_MISSING' };
  }
  if (input.examinedVersion !== input.currentVersion) {
    return { ok: false, code: 'VERSION_CONFLICT' };
  }
  const projectPersons = [input.studentId, input.supervisorId];
  // A declared relationship to a project person means the member must recuse.
  const declaredConflict = input.declaredConflictPersonIds.some((personId) =>
    projectPersons.includes(personId),
  );
  // A relationship the data shows but the member did not declare is undisclosed.
  const undisclosedConflict = input.detectedRelatedPersonIds.some(
    (personId) => !input.declaredConflictPersonIds.includes(personId),
  );
  if (declaredConflict || undisclosedConflict) {
    return { ok: false, code: 'CONFLICT_OF_INTEREST' };
  }
  const reasoned = input.reasons.some((reason) => reason.trim() !== '');
  if (input.decision !== 'approve' && !reasoned) {
    return { ok: false, code: 'REASON_REQUIRED' };
  }
  return {
    ok: true,
    appealState: input.decision === 'approve' ? 'not_applicable' : 'open',
  };
}

export interface FeedbackRecord {
  readonly reasons: readonly string[];
  readonly internalNotes: string;
}

/**
 * Returns feedback only to a named, authorised audience with minimum disclosure:
 * internal notes are never released. An unauthorised audience gets null.
 */
export function feedbackForAudience(
  authorised: readonly FeedbackAudience[],
  audience: FeedbackAudience,
  feedback: FeedbackRecord,
): { readonly reasons: readonly string[] } | null {
  if (!authorised.includes(audience)) return null;
  return { reasons: [...feedback.reasons] };
}

/**
 * A correction or appeal adds a new record and keeps the original outcome; it
 * never replaces it and never grants data-collection permission.
 */
export function recordCorrection<T extends { readonly outcome: string }>(
  original: T,
  correction: { readonly outcome: string },
): {
  readonly original: T;
  readonly correction: { readonly outcome: string };
  readonly impliesCollection: false;
} {
  return { original, correction, impliesCollection: false };
}
