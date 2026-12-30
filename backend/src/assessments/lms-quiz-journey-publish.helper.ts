import type { Prisma } from '@prisma/client';
import {
  localToInstant,
  type LmsQuizPublishReason,
} from '../common/graph-lms-quiz-journey-policy-helper';
import type { LmsQuizDraft } from './lms-quiz-journey-ports';
import {
  liveAssignmentOnly,
  type AssignmentReaderClient,
} from '../teacher/teaching-assignee.helper';

/**
 * Publication reads for BPB-LMS-QUIZ-JOURNEY (FR-001). Every query carries tenant and leaf
 * school predicates; the cohort is derived here from current enrolment, never from the client.
 */

/** Hard bound on one cohort snapshot read; a larger section is refused, never truncated. */
export const LMS_COHORT_READ_LIMIT = 500;

/** Bound on the assignments read for the staff quiz list. */
export const LMS_ASSIGNMENT_READ_LIMIT = 200;

type Tx = Prisma.TransactionClient;

function today(serverNow: Date): Date {
  return new Date(serverNow.toISOString().slice(0, 10));
}

/** Live assignment: this actor teaches this subject in this active section of this school. */
export async function findLiveQuizAssignment(
  tx: Pick<Tx, 'class_subjects'> & AssignmentReaderClient,
  tenantId: string,
  organizationId: string,
  actorId: string,
  classSectionId: string,
  subjectId: string,
  serverNow: Date,
): Promise<string | null> {
  const row = await tx.class_subjects.findFirst({
    where: {
      tenant_id: tenantId,
      teacher_id: actorId,
      ...(await liveAssignmentOnly(tx, tenantId, actorId)),
      class_section_id: classSectionId,
      subject_id: subjectId,
      OR: [{ effective_to: null }, { effective_to: { gte: today(serverNow) } }],
      class_sections: {
        tenant_id: tenantId,
        is_active: true,
        classes: { tenant_id: tenantId, organization_id: organizationId },
      },
    },
    select: { id: true },
  });
  return row?.id ?? null;
}

/** All live (section, subject) assignments of the actor in one school, bounded. */
export async function listLiveQuizAssignments(
  tx: Pick<Tx, 'class_subjects'> & AssignmentReaderClient,
  tenantId: string,
  organizationId: string,
  actorId: string,
  serverNow: Date,
): Promise<{ class_section_id: string; subject_id: string }[]> {
  return tx.class_subjects.findMany({
    where: {
      tenant_id: tenantId,
      teacher_id: actorId,
      ...(await liveAssignmentOnly(tx, tenantId, actorId)),
      OR: [{ effective_to: null }, { effective_to: { gte: today(serverNow) } }],
      class_sections: {
        tenant_id: tenantId,
        is_active: true,
        classes: { tenant_id: tenantId, organization_id: organizationId },
      },
    },
    select: { class_section_id: true, subject_id: true },
    orderBy: { id: 'asc' },
    take: LMS_ASSIGNMENT_READ_LIMIT,
  });
}

export interface LmsCohortMember {
  learnerId: string;
  enrolmentRef: string;
}

/** Current enrolment in the section of this school; bounded read (limit + 1 detects overflow). */
export async function deriveQuizCohort(
  tx: Pick<Tx, 'student_enrollments'>,
  tenantId: string,
  organizationId: string,
  classSectionId: string,
): Promise<{ members: LmsCohortMember[]; overflow: boolean }> {
  const rows = await tx.student_enrollments.findMany({
    where: {
      tenant_id: tenantId,
      class_section_id: classSectionId,
      status: 'enrolled',
      deleted_at: null,
      students: {
        tenant_id: tenantId,
        organization_id: organizationId,
        deleted_at: null,
      },
    },
    select: { id: true, student_id: true },
    orderBy: { id: 'asc' },
    take: LMS_COHORT_READ_LIMIT + 1,
  });
  const unique = new Map<string, string>();
  for (const r of rows.slice(0, LMS_COHORT_READ_LIMIT)) {
    if (!unique.has(r.student_id)) unique.set(r.student_id, r.id);
  }
  return {
    members: [...unique].map(([learnerId, enrolmentRef]) => ({
      learnerId,
      enrolmentRef,
    })),
    overflow: rows.length > LMS_COHORT_READ_LIMIT,
  };
}

/** Approved policy VALUES must exist (LB-07); this feature never defaults them. */
export function checkPolicyValues(draft: LmsQuizDraft): LmsQuizPublishReason[] {
  const reasons: LmsQuizPublishReason[] = [];
  if (!draft.durationSeconds || draft.durationSeconds <= 0) {
    reasons.push({
      class: 'policy',
      detail: 'POLICY_VALUE_MISSING',
      ref: 'timing',
    });
  }
  if (draft.capAtWindowClose === null) {
    reasons.push({
      class: 'policy',
      detail: 'POLICY_VALUE_MISSING',
      ref: 'timing',
    });
  }
  if (!draft.attemptAllowance || draft.attemptAllowance <= 0) {
    reasons.push({
      class: 'policy',
      detail: 'POLICY_VALUE_MISSING',
      ref: 'attempt',
    });
  }
  return reasons;
}

export function resolveWindow(
  opensLocal: string,
  closesLocal: string,
  timezone: string,
): { opensAt: Date | null; closesAt: Date | null; timezone: string | null } {
  const opensAt = localToInstant(opensLocal, timezone);
  const closesAt = localToInstant(closesLocal, timezone);
  return { opensAt, closesAt, timezone: opensAt && closesAt ? timezone : null };
}

export async function nextPublicationVersion(
  tx: Pick<Tx, 'lms_quiz_publications'>,
  tenantId: string,
  organizationId: string,
  quizId: string,
): Promise<number> {
  const last = await tx.lms_quiz_publications.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      quiz_id: quizId,
    },
    orderBy: { version_no: 'desc' },
    select: { version_no: true },
  });
  return (last?.version_no ?? 0) + 1;
}

/** Question refs only (ids, versions, positions): no content, no keys. */
export function questionSnapshot(draft: LmsQuizDraft): Prisma.InputJsonValue {
  return [...draft.questions]
    .sort((a, b) => a.position - b.position)
    .map((q) => ({
      question_id: q.questionId,
      question_version_id: q.questionVersionId,
      position: q.position,
    }));
}

export function policySnapshot(draft: LmsQuizDraft): Prisma.InputJsonValue {
  return draft.policies.map((p) => ({
    kind: p.kind,
    policy_version_id: p.policyVersionId,
  }));
}

export function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: unknown }).code === 'P2002'
  );
}
