import type { lms_quiz_attempts } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  explanationDisclosed,
  projectLearnerQuestion,
  readVersionOrder,
} from '../common/graph-lms-quiz-model-policy-helper';
import type { LmsQuizAuthorityVersionPort } from './lms-quiz-model-ports';
import {
  pointsWire,
  resolveQuizTenant,
  type QuizScope,
  type QuizTx,
} from './lms-quiz-model.helper';
import { LMS_QUIZ_MAX_QUESTIONS_PER_VERSION } from './lms-quiz-question-schema.helper';

/**
 * BPB-LMS-QUIZ-MODEL learner-side helpers (FR-004, FR-005, FR-007): learner
 * scope from the caller's own student record, the current relationship to
 * the quiz anchor, and the learner attempt projection. The projection is an
 * allowlist: it never selects from lms_question_keys and includes an
 * explanation only when the published policy opens it. Results are never part
 * of it (grading lives in the separate result aggregate).
 */
export interface LearnerScope extends QuizScope {
  studentId: string;
}

export async function resolveLearner(
  prisma: PrismaService,
  userId: string,
): Promise<LearnerScope> {
  const tenantId = await resolveQuizTenant(prisma, userId);
  const student = await prisma.students.findFirst({
    where: { profile_id: userId, tenant_id: tenantId, deleted_at: null },
    select: { id: true, organization_id: true },
  });
  if (!student)
    throw new DomainException(ErrorCode.QUIZ_NOT_FOUND, 'Quiz not found');
  return {
    tenantId,
    organizationId: student.organization_id,
    userId,
    studentId: student.id,
  };
}

/** Current enrolment in the quiz's class plus a versioned relationship fact. */
export async function learnerRelationshipVersion(
  prisma: PrismaService,
  versions: LmsQuizAuthorityVersionPort,
  learner: LearnerScope,
  anchor: { classId: string; subjectId: string },
): Promise<number | null> {
  const enrolment = await prisma.student_enrollments.findFirst({
    where: {
      tenant_id: learner.tenantId,
      student_id: learner.studentId,
      status: 'enrolled',
      deleted_at: null,
      class_sections: { tenant_id: learner.tenantId, class_id: anchor.classId },
    },
    select: { id: true },
  });
  if (!enrolment) return null;
  const version = await versions.learnerRelationshipVersion(
    learner.tenantId,
    learner.organizationId,
    learner.studentId,
    anchor,
  );
  return typeof version === 'number' &&
    Number.isInteger(version) &&
    version >= 1
    ? version
    : null;
}

/** The caller's own attempt, tenant + school + learner scoped (404 otherwise). */
export async function loadOwnAttempt(
  tx: QuizTx | PrismaService,
  learner: LearnerScope,
  attemptId: string,
) {
  const attempt = await tx.lms_quiz_attempts.findFirst({
    where: {
      id: attemptId,
      tenant_id: learner.tenantId,
      organization_id: learner.organizationId,
      student_id: learner.studentId,
    },
  });
  if (!attempt)
    throw new DomainException(ErrorCode.ATTEMPT_NOT_FOUND, 'Attempt not found');
  return attempt;
}

export function attemptView(a: lms_quiz_attempts) {
  return {
    id: a.id,
    quiz_id: a.quiz_id,
    quiz_version_id: a.quiz_version_id,
    attempt_no: a.attempt_no,
    status: a.status,
    row_version: a.row_version,
    started_at: a.started_at.toISOString(),
    deadline_at: a.deadline_at.toISOString(),
  };
}

/** Learner projection of an attempt on its own bound version and order. */
export async function learnerAttemptProjection(
  prisma: PrismaService,
  learner: LearnerScope,
  attempt: lms_quiz_attempts,
  now: Date,
) {
  const scope = {
    tenant_id: learner.tenantId,
    organization_id: learner.organizationId,
  };
  const version = await prisma.lms_quiz_versions.findFirst({
    where: { ...scope, id: attempt.quiz_version_id },
    select: { version_no: true, question_order: true, policy_version_id: true },
  });
  if (!version)
    throw new DomainException(ErrorCode.ATTEMPT_NOT_FOUND, 'Attempt not found');
  const order = readVersionOrder(version.question_order).slice(
    0,
    LMS_QUIZ_MAX_QUESTIONS_PER_VERSION,
  );
  const ids = order.map((o) => o.question_id);
  const [policy, questions, entries] = await Promise.all([
    prisma.lms_quiz_policy_versions.findFirst({
      where: { ...scope, id: version.policy_version_id },
      select: {
        explanation_policy: true,
        closes_at: true,
        closes_inclusive: true,
      },
    }),
    prisma.lms_questions.findMany({
      where: { ...scope, quiz_id: attempt.quiz_id, id: { in: ids } },
      select: {
        id: true,
        question_type: true,
        version_no: true,
        prompt: true,
        points: true,
        payload: true,
        accessibility: true,
      },
      take: LMS_QUIZ_MAX_QUESTIONS_PER_VERSION,
    }),
    prisma.lms_answer_entries.findMany({
      where: { ...scope, attempt_id: attempt.id },
      // Latest entry per question (highest sequence); every entry stays stored.
      orderBy: [{ question_id: 'asc' }, { sequence_no: 'desc' }],
      distinct: ['question_id'],
      select: {
        question_id: true,
        sequence_no: true,
        state: true,
        response: true,
        response_type: true,
      },
      take: LMS_QUIZ_MAX_QUESTIONS_PER_VERSION,
    }),
  ]);
  // No result aggregate exists in this feature, so a released result is never assumed.
  const disclose =
    !!policy && explanationDisclosed({ ...policy, resultReleased: false }, now);
  const explanations = disclose
    ? await prisma.lms_question_explanations.findMany({
        where: { ...scope, quiz_id: attempt.quiz_id, question_id: { in: ids } },
        select: { question_id: true, explanation: true },
        take: LMS_QUIZ_MAX_QUESTIONS_PER_VERSION,
      })
    : [];
  const byId = new Map(questions.map((q) => [q.id, q]));
  const explained = new Map(
    explanations.map((e) => [e.question_id, e.explanation]),
  );
  const latest = new Map<string, (typeof entries)[number]>();
  for (const entry of entries)
    if (!latest.has(entry.question_id)) latest.set(entry.question_id, entry);
  return {
    attempt: attemptView(attempt),
    version_no: version.version_no,
    deadline_passed: now.getTime() >= attempt.deadline_at.getTime(),
    questions: order.flatMap((o) => {
      const q = byId.get(o.question_id);
      if (!q) return [];
      const view = projectLearnerQuestion({
        ...q,
        points: pointsWire(q.points),
      });
      const explanation = explained.get(q.id);
      return [explanation ? { ...view, explanation } : view];
    }),
    answers: [...latest.values()],
  };
}
