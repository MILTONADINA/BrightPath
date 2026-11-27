import { ConflictException, Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { LmsQuizCapability } from '../common/capabilities/lms-quiz-model.capabilities';
import { loadEffectiveTeachingAssignments } from '../teacher/teacher-effective-assignment.helper';
import {
  verifyQuizAnchor,
  type AnchorVerdict,
} from '../common/graph-lms-quiz-model-policy-helper';
import type {
  LmsQuizAnchorRef,
  LmsQuizCapabilityGrantPort,
} from './lms-quiz-model-ports';
import { decimalToWire } from './lms-quiz-exact-decimal.helper';
import { LMS_OPERATION } from '../lms/lms-provenance-operations';

/**
 * BPB-LMS-QUIZ-MODEL shared scope helpers: tenant/school derivation, the
 * capability + current-assignment authority checks, in-transaction audit and
 * wire mappers. Every Prisma query carries an explicit tenant_id and leaf
 * organization_id predicate (backend Prisma bypasses RLS).
 */
const logger = new Logger('LmsQuizModel');

export type QuizTx = Prisma.TransactionClient;

export interface QuizScope {
  tenantId: string;
  organizationId: string;
  userId: string;
}

/** Tenant always comes from the caller's profile, never from the client. */
export async function resolveQuizTenant(
  prisma: PrismaService,
  userId: string,
): Promise<string> {
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!profile?.tenant_id)
    throw new DomainException(ErrorCode.QUIZ_NOT_FOUND, 'Quiz not found');
  return profile.tenant_id;
}

/** Re-derive the leaf school from the anchor rows inside the caller's tenant. */
export async function resolveQuizAnchor(
  prisma: PrismaService,
  tenantId: string,
  refs: { offering_id?: string; class_id?: string; subject_id?: string },
): Promise<AnchorVerdict> {
  const [klass, subject] = await Promise.all([
    refs.class_id
      ? prisma.classes.findFirst({
          where: { id: refs.class_id, tenant_id: tenantId },
          select: { organization_id: true },
        })
      : null,
    refs.subject_id
      ? prisma.subjects.findFirst({
          where: { id: refs.subject_id, tenant_id: tenantId },
          select: { departments: { select: { organization_id: true } } },
        })
      : null,
  ]);
  return verifyQuizAnchor({
    offeringId: refs.offering_id,
    classId: refs.class_id,
    subjectId: refs.subject_id,
    classOrganizationId: klass?.organization_id ?? null,
    subjectOrganizationId: subject?.departments?.organization_id ?? null,
  });
}

/** The leaf school in which the capability is currently granted, or a denial. */
export async function requireQuizCapability(
  grants: LmsQuizCapabilityGrantPort,
  tenantId: string,
  userId: string,
  capability: LmsQuizCapability,
  signal = 'quiz_authority_denied',
): Promise<string> {
  const organizationId = await grants.grantedOrganizationId(
    tenantId,
    userId,
    capability,
  );
  if (!organizationId) {
    logger.warn({ signal, capability });
    throw new DomainException(
      capability === 'lms.quiz.author'
        ? ErrorCode.QUIZ_AUTHORITY_DENIED
        : ErrorCode.KEY_ACCESS_DENIED,
      'Not authorized for this quiz operation',
    );
  }
  return organizationId;
}

/** Current (effective-dated) teaching assignment on the exact class + subject. */
export async function hasCurrentTeachingAssignment(
  prisma: PrismaService,
  scope: QuizScope,
  anchor: LmsQuizAnchorRef,
): Promise<boolean> {
  const assignments = await loadEffectiveTeachingAssignments(
    prisma,
    scope.tenantId,
    scope.userId,
    {
      tenantWide: false,
      organizationIds: [scope.organizationId],
    },
  );
  return assignments.some(
    (a) =>
      a.subjectId === anchor.subjectId && a.parentClassId === anchor.classId,
  );
}

const QUIZ_SELECT = {
  id: true,
  tenant_id: true,
  organization_id: true,
  class_id: true,
  subject_id: true,
  offering_id: true,
  title: true,
  assessment_category_version: true,
  status: true,
  row_version: true,
  created_at: true,
  updated_at: true,
} as const;

/** Tenant + school scoped quiz read; a foreign quiz answers 404, never 403. */
export async function loadScopedQuiz(
  prisma: PrismaService | QuizTx,
  scope: QuizScope,
  quizId: string,
) {
  const quiz = await prisma.lms_quizzes.findFirst({
    where: {
      id: quizId,
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
    },
    select: QUIZ_SELECT,
  });
  if (!quiz)
    throw new DomainException(ErrorCode.QUIZ_NOT_FOUND, 'Quiz not found');
  return quiz;
}

export type ScopedQuiz = Awaited<ReturnType<typeof loadScopedQuiz>>;

/** Anchor of a stored quiz (class + subject composite). */
export function quizAnchor(quiz: ScopedQuiz): LmsQuizAnchorRef {
  return { classId: quiz.class_id ?? '', subjectId: quiz.subject_id ?? '' };
}

/** Append one audit fact inside the caller's transaction (BP-AUDIT-ATOMICITY-001). */
export async function writeQuizAudit(
  tx: QuizTx,
  scope: QuizScope,
  action: string,
  subjectType: string,
  subjectId: string,
  purpose?: string,
): Promise<void> {
  await tx.lms_quiz_audit_events.create({
    data: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      actor_id: scope.userId,
      operation_id: LMS_OPERATION.quizAudit,
      action,
      subject_type: subjectType,
      subject_id: subjectId,
      purpose: purpose ?? null,
    },
  });
}

/**
 * A body intent_id reused with different content: the same registered code the
 * shared IdempotencyInterceptor answers for a reused Idempotency-Key.
 */
export function intentReused(): never {
  throw new ConflictException({
    code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    message: 'This intent is already bound to different request content.',
  });
}

/** Unique-violation detector for intent replay and allocation races. */
export function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    ((error as { code?: string }).code === 'P2002' ||
      (error as { code?: string }).code === 'P2034')
  );
}

export function quizView(quiz: ScopedQuiz) {
  return {
    id: quiz.id,
    title: quiz.title,
    assessment_category_version: quiz.assessment_category_version,
    class_id: quiz.class_id,
    subject_id: quiz.subject_id,
    offering_id: quiz.offering_id,
    status: quiz.status,
    row_version: quiz.row_version,
    created_at: quiz.created_at.toISOString(),
    updated_at: quiz.updated_at.toISOString(),
  };
}

/** Points as exact strings; no number conversion. */
export function pointsWire(points: { toString(): string }): string {
  return decimalToWire(points);
}
