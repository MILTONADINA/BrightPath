import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  assessPublicationReadiness,
  type OrderEntry,
} from '../common/graph-lms-quiz-model-policy-helper';
import { LMS_QUIZ_MAX_QUESTIONS_PER_VERSION } from './lms-quiz-question-schema.helper';
import { decimalToWire } from './lms-quiz-exact-decimal.helper';
import { policyFacts } from './lms-quiz-policy.helper';
import {
  writeQuizAudit,
  type QuizScope,
  type QuizTx,
} from './lms-quiz-model.helper';

/**
 * BPB-LMS-QUIZ-MODEL version primitives (FR-002, FR-006). A quiz version is an
 * immutable snapshot binding the latest policy version and a deterministic
 * order of exact question versions. It is created only when every publication
 * input is present; the publication route itself belongs to
 * BPB-LMS-QUIZ-JOURNEY, which reuses `createQuizVersion`.
 */

/** Current authoring questions of one quiz, scoped and bounded. */
export function loadQuizQuestions(
  tx: QuizTx,
  scope: QuizScope,
  quizId: string,
) {
  return tx.lms_questions.findMany({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      quiz_id: quizId,
    },
    orderBy: [{ position: 'asc' }, { created_at: 'asc' }],
    take: LMS_QUIZ_MAX_QUESTIONS_PER_VERSION,
  });
}

/** Gather the readiness facts and return the pure verdict plus the policy row. */
export async function quizReadiness(
  tx: QuizTx,
  scope: QuizScope,
  quizId: string,
  creatorAuthorityCurrent: boolean,
) {
  const [policy, questions] = await Promise.all([
    tx.lms_quiz_policy_versions.findFirst({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        quiz_id: quizId,
      },
      orderBy: { version_no: 'desc' },
    }),
    loadQuizQuestions(tx, scope, quizId),
  ]);
  const keys = questions.length
    ? await tx.lms_question_keys.findMany({
        where: {
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
          quiz_id: quizId,
          question_id: { in: questions.map((q) => q.id) },
        },
        select: { question_id: true, version_no: true },
        take: LMS_QUIZ_MAX_QUESTIONS_PER_VERSION * 10,
      })
    : [];
  const keyed = new Set(keys.map((k) => `${k.question_id}:${k.version_no}`));
  const verdict = assessPublicationReadiness({
    policy: policy ? policyFacts(policy) : null,
    creatorAuthorityCurrent,
    questions: questions.map((q) => ({
      id: q.id,
      points: decimalToWire(q.points),
      // No stored rubric permission for zero points exists yet (open question).
      zero_points_permitted: false,
      has_text_alternative: hasTextAlternative(q.accessibility),
      has_key: keyed.has(`${q.id}:${q.version_no}`),
    })),
  });
  return { verdict, policy, questions };
}

function hasTextAlternative(accessibility: unknown): boolean {
  const alt = (accessibility as { text_alternative?: unknown } | null)
    ?.text_alternative;
  return typeof alt === 'string' && alt.trim() !== '';
}

/**
 * Insert the next immutable quiz version with the given order. Refuses with
 * every missing input listed when the quiz is not publishable.
 */
export async function createQuizVersion(
  tx: QuizTx,
  scope: QuizScope,
  quizId: string,
  order: (
    current: ReadonlyArray<{ id: string; version_no: number }>,
  ) => OrderEntry[],
  intentId: string,
  creatorAuthorityCurrent: boolean,
) {
  const { verdict, policy, questions } = await quizReadiness(
    tx,
    scope,
    quizId,
    creatorAuthorityCurrent,
  );
  if (!verdict.ok || !policy) {
    throw new DomainException(
      ErrorCode.QUIZ_PUBLICATION_REFUSED,
      'Quiz cannot be published',
      {
        missing: verdict.ok ? ['SCORING_POLICY'] : verdict.missing,
      },
    );
  }
  const latest = await tx.lms_quiz_versions.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      quiz_id: quizId,
    },
    orderBy: { version_no: 'desc' },
    select: { version_no: true },
  });
  const version = await tx.lms_quiz_versions.create({
    data: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      quiz_id: quizId,
      version_no: (latest?.version_no ?? 0) + 1,
      policy_version_id: policy.id,
      question_order: order(questions) as unknown as Prisma.InputJsonValue,
      published_by: scope.userId,
      intent_id: intentId,
    },
  });
  await writeQuizAudit(
    tx,
    scope,
    'quiz.versioned',
    'lms_quiz_version',
    version.id,
  );
  return version;
}

/** Latest published version of a quiz (the one new attempts use). */
export function latestQuizVersion(
  tx: QuizTx,
  scope: QuizScope,
  quizId: string,
) {
  return tx.lms_quiz_versions.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      quiz_id: quizId,
    },
    orderBy: { version_no: 'desc' },
  });
}

export function versionView(v: {
  id: string;
  quiz_id: string;
  version_no: number;
  question_order: unknown;
  created_at: Date;
}) {
  return {
    id: v.id,
    quiz_id: v.quiz_id,
    version_no: v.version_no,
    question_order: v.question_order,
    created_at: v.created_at.toISOString(),
  };
}
