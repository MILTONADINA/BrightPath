/**
 * Feature 01 (academic publication) — typed portal client for grade appeals
 * (BP-GRADE-APPEAL-001, FR-012, US-01.12).
 *
 *   POST /academic-publication/grades/:versionId/appeals
 *   POST /academic-publication/grades/appeals/:appealId/resolution
 *
 * The appeal stage exists only when the school's signed assessment policy has
 * one (LB-07-ACADEMIC); otherwise the server answers 403 GRADE.STAGE.DISABLED.
 * In FIRST_SCHOOL_PORTAL_V1 appeals are staff-filed only: there is no learner
 * or guardian appellant surface (O-01-2).
 *
 * Each mutation carries ONE stable intent: the same `intent_id` in the body
 * and in the `Idempotency-Key` header; a retry after an indeterminate failure
 * reuses it.
 *
 * An appeal never rewrites a grade: a CORRECT outcome appends a linked
 * correction version (`correction_version_id`) that follows the configured
 * review path.
 */
import { backendApi } from '../backendApi';

const BASE = '/academic-publication/grades';

export const APPEAL_OUTCOMES = ['CONFIRM', 'REMAND', 'CORRECT'] as const;
export type GradeAppealOutcome = (typeof APPEAL_OUTCOMES)[number];

export type GradeAppealStatus = 'FILED' | 'CONFIRMED' | 'REMANDED' | 'CORRECTED';

/** Mirrors the backend DTO limits (UX duplicate only; the server enforces). */
export const APPEAL_GROUNDS_MAX = 2000;
export const APPEAL_EVIDENCE_MAX_REFS = 20;
export const APPEAL_EVIDENCE_REF_MAX = 200;

/** Appeal case facts (never the grade value or a learner name). */
export interface GradeAppealView {
  id: string;
  published_version_id: string;
  assessment_id: string;
  learner_id: string;
  status: GradeAppealStatus;
  deadline_at: string;
  evidence_count: number;
  reviewer_id: string | null;
  decision_reason: string | null;
  next_review_notice: string | null;
  correction_version_id: string | null;
  filed_at: string;
  decided_at: string | null;
}

export interface FileGradeAppealInput {
  intentId: string;
  grounds: string;
  /** Evidence references (document ids); the minimum comes from the policy. */
  evidenceRefs: string[];
}

export interface ResolveGradeAppealInput {
  intentId: string;
  outcome: GradeAppealOutcome;
  reason: string;
  nextReviewNotice: string;
  /** Required when outcome is CORRECT; decimal string. */
  correctedValue?: string;
  /** The reviewer declares a conflict of interest (server refuses with 403). */
  conflictDeclared: boolean;
}

function intentHeaders(intentId: string) {
  return { headers: { 'Idempotency-Key': intentId } };
}

/** Distinct, trimmed, non-empty evidence references in input order. */
export function normaliseEvidenceRefs(refs: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of refs) {
    const ref = raw.trim();
    if (!ref || seen.has(ref)) continue;
    seen.add(ref);
    out.push(ref);
  }
  return out;
}

/** File one appeal against the current published version of a grade. */
export async function fileGradeAppeal(
  versionId: string,
  input: FileGradeAppealInput,
): Promise<GradeAppealView> {
  const { data } = await backendApi.post<GradeAppealView>(
    `${BASE}/${encodeURIComponent(versionId)}/appeals`,
    {
      intent_id: input.intentId,
      grounds: input.grounds,
      evidence_refs: normaliseEvidenceRefs(input.evidenceRefs),
    },
    intentHeaders(input.intentId),
  );
  return data;
}

/** Confirm, remand or correct one appeal with reason and next-review notice. */
export async function resolveGradeAppeal(
  appealId: string,
  input: ResolveGradeAppealInput,
): Promise<GradeAppealView> {
  const body: Record<string, unknown> = {
    intent_id: input.intentId,
    outcome: input.outcome,
    reason: input.reason,
    next_review_notice: input.nextReviewNotice,
    conflict_declared: input.conflictDeclared,
  };
  if (input.outcome === 'CORRECT' && input.correctedValue) {
    body.corrected_value = input.correctedValue;
  }
  const { data } = await backendApi.post<GradeAppealView>(
    `${BASE}/appeals/${encodeURIComponent(appealId)}/resolution`,
    body,
    intentHeaders(input.intentId),
  );
  return data;
}
