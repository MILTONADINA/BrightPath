import { Logger } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type {
  LmsQuizAnchorRef,
  LmsQuizAuthorityVersionPort,
  LmsQuizCapabilityGrantPort,
} from './lms-quiz-model-ports';
import {
  hasCurrentTeachingAssignment,
  loadScopedQuiz,
  quizAnchor,
  quizSchool,
  requireQuizCapability,
  resolveQuizTenant,
  type QuizScope,
  type ScopedQuiz,
} from './lms-quiz-model.helper';

const logger = new Logger('LmsQuizAuthority');

/**
 * Creator authority for BPB-LMS-QUIZ-MODEL authoring (Data Ownership:
 * "current staff assignment plus the exact quiz-authoring capability; their
 * versions are stored on the quiz"). All three must hold: the capability is
 * granted in the anchor's school, the caller teaches the exact class+subject
 * today, and a versioned assignment fact exists. Any miss is a denial.
 */
export interface QuizAuthorDeps {
  prisma: PrismaService;
  grants: LmsQuizCapabilityGrantPort;
  versions: LmsQuizAuthorityVersionPort;
}

export interface AuthorizedAuthor {
  scope: QuizScope;
  creatorAssignmentVersion: number;
}

export async function authorizeAuthorForAnchor(
  deps: QuizAuthorDeps,
  userId: string,
  tenantId: string,
  organizationId: string,
  anchor: LmsQuizAnchorRef,
): Promise<AuthorizedAuthor> {
  await requireQuizCapability(
    deps.grants,
    { tenantId, organizationId },
    userId,
    'lms.quiz.author',
  );
  const scope: QuizScope = { tenantId, organizationId, userId };
  const version = await currentCreatorVersion(deps, scope, anchor);
  if (version === null) {
    throw new DomainException(
      ErrorCode.QUIZ_AUTHORITY_DENIED,
      'Not authorized for this quiz operation',
    );
  }
  return { scope, creatorAssignmentVersion: version };
}

/** Version of the caller's current assignment on the anchor, or null. */
export async function currentCreatorVersion(
  deps: QuizAuthorDeps,
  scope: QuizScope,
  anchor: LmsQuizAnchorRef,
): Promise<number | null> {
  if (!(await hasCurrentTeachingAssignment(deps.prisma, scope, anchor)))
    return null;
  const version = await deps.versions.creatorAssignmentVersion(
    scope.tenantId,
    scope.organizationId,
    scope.userId,
    anchor,
  );
  return typeof version === 'number' &&
    Number.isInteger(version) &&
    version >= 1
    ? version
    : null;
}

/** Authorize an author against an existing quiz in the granted school. */
export async function authorizeAuthorForQuiz(
  deps: QuizAuthorDeps,
  userId: string,
  quizId: string,
): Promise<AuthorizedAuthor & { quiz: ScopedQuiz }> {
  const tenantId = await resolveQuizTenant(deps.prisma, userId);
  const organizationId = await quizSchool(deps.prisma, tenantId, quizId);
  // An absent quiz and one of a school the caller cannot author answer alike.
  if (
    !organizationId ||
    !(await deps.grants.holds(
      { tenantId, organizationId },
      userId,
      'lms.quiz.author',
    ))
  ) {
    logger.warn({
      signal: 'quiz_authority_denied',
      capability: 'lms.quiz.author',
    });
    throw new DomainException(ErrorCode.QUIZ_NOT_FOUND, 'Quiz not found');
  }
  const scope: QuizScope = { tenantId, organizationId, userId };
  const quiz = await loadScopedQuiz(deps.prisma, scope, quizId);
  const version = await currentCreatorVersion(deps, scope, quizAnchor(quiz));
  if (version === null) {
    throw new DomainException(
      ErrorCode.QUIZ_AUTHORITY_DENIED,
      'Not authorized for this quiz operation',
    );
  }
  return { scope, creatorAssignmentVersion: version, quiz };
}
