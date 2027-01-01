import { ConflictException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { evaluatePublication } from '../common/graph-lms-quiz-journey-policy-helper';
import type {
  LmsQuizCapabilityGrants,
  LmsQuizDraftSource,
} from './lms-quiz-journey-ports';
import {
  assertLmsSchoolInScope,
  assertSameIntentDigest,
  lmsQuizNotFound,
  lmsRequestDigest,
  notPublishable,
  toPublicationDto,
  writeLmsQuizAudit,
} from './lms-quiz-journey.helper';
import {
  checkPolicyValues,
  deriveQuizCohort,
  findLiveQuizAssignment,
  isUniqueViolation,
  nextPublicationVersion,
  policySnapshot,
  questionSnapshot,
  resolveWindow,
} from './lms-quiz-journey-publish.helper';
import { signalPublicationRefused } from './lms-quiz-journey-signals.helper';
import type {
  LmsQuizJourneyPublicationDto,
  LmsQuizJourneyPublishDto,
} from './dto/lms-quiz-journey.dto';
import { LMS_OPERATION } from '../lms/lms-provenance-operations';

function staleBase(message: string): ConflictException {
  return new ConflictException({ code: 'STALE_BASE_VERSION', message });
}

/**
 * FR-003: marks a step-up refusal as proven to have had no effect, so the
 * replay interceptor releases the key and the same intent can be sent again.
 */
function releaseOnStepUp(error: unknown): never {
  if (
    error instanceof DomainException &&
    error.code === ErrorCode.SECURITY_STEP_UP_REQUIRED
  )
    Object.assign(error, { provenNoEffect: true });
  throw error;
}

export async function publishLmsQuiz(
  prisma: PrismaService,
  drafts: LmsQuizDraftSource,
  grants: LmsQuizCapabilityGrants,
  actorId: string,
  quizId: string,
  dto: LmsQuizJourneyPublishDto,
  scope: ActorOrganizationScope | undefined,
  tenantId: string,
): Promise<LmsQuizJourneyPublicationDto> {
  const organizationId = dto.organization_id;
  assertLmsSchoolInScope(scope, organizationId);
  const digest = lmsRequestDigest({
    op: 'lms.quiz.publish',
    actorId,
    quizId,
    organizationId,
    base: dto.base_version,
    opens: dto.window_opens_local,
    closes: dto.window_closes_local,
    tz: dto.timezone,
    calendar: dto.calendar_version_id,
  });
  // Asked before the transaction, so a step-up refusal here wrote nothing.
  const capability = await grants
    .holds({ tenantId, organizationId }, actorId, 'lms.quiz.publish')
    .catch(releaseOnStepUp);
  // FR-003: without the named grant there is no quiz, for a first call and a
  // replay alike, and nothing of the draft or a publication is read.
  if (!capability) throw lmsQuizNotFound();
  try {
    return await prisma.$transaction(async (tx) => {
      const replay = await tx.lms_quiz_publications.findFirst({
        where: {
          tenant_id: tenantId,
          organization_id: organizationId,
          intent_id: dto.intent_id,
        },
      });
      if (replay) {
        assertSameIntentDigest(replay.request_digest, digest);
        return toPublicationDto(replay);
      }
      const draft = await drafts.loadDraft(
        tx,
        { tenantId, organizationId },
        quizId,
      );
      if (
        !draft ||
        draft.organizationId !== organizationId ||
        draft.quizId !== quizId
      ) {
        throw lmsQuizNotFound();
      }
      if (draft.baseVersion !== dto.base_version) {
        throw staleBase(
          'This quiz changed since you opened it. Reload and try again.',
        );
      }
      const now = new Date();
      const assignmentRef = await findLiveQuizAssignment(
        tx,
        tenantId,
        organizationId,
        actorId,
        draft.classSectionId,
        draft.subjectId,
        now,
      );
      const window = resolveWindow(
        dto.window_opens_local,
        dto.window_closes_local,
        dto.timezone,
      );
      const cohort = await deriveQuizCohort(
        tx,
        tenantId,
        organizationId,
        draft.classSectionId,
      );
      const verdict = evaluatePublication({
        questions: draft.questions,
        policies: draft.policies,
        window,
        requestedModes: draft.requestedModes,
        hasLiveAssignment: assignmentRef !== null,
        hasPublishCapability: capability,
        cohortSize: cohort.overflow ? 0 : cohort.members.length,
        now,
      });
      const reasons = [...verdict.reasons, ...checkPolicyValues(draft)];
      if (cohort.overflow)
        reasons.push({ class: 'cohort', detail: 'COHORT_TOO_LARGE' });
      if (
        reasons.length > 0 ||
        !assignmentRef ||
        !window.opensAt ||
        !window.closesAt
      ) {
        signalPublicationRefused(reasons);
        throw notPublishable(reasons);
      }
      const versionNo = await nextPublicationVersion(
        tx,
        tenantId,
        organizationId,
        quizId,
      );
      const publication = await tx.lms_quiz_publications.create({
        data: {
          tenant_id: tenantId,
          organization_id: organizationId,
          quiz_id: quizId,
          version_no: versionNo,
          base_version: dto.base_version,
          class_section_id: draft.classSectionId,
          subject_id: draft.subjectId,
          question_snapshot: questionSnapshot(draft),
          policy_snapshot: policySnapshot(draft),
          duration_seconds: draft.durationSeconds as number,
          attempt_allowance: draft.attemptAllowance as number,
          cap_at_window_close: draft.capAtWindowClose as boolean,
          window_opens_local: dto.window_opens_local,
          window_closes_local: dto.window_closes_local,
          timezone: dto.timezone,
          calendar_version_id: dto.calendar_version_id,
          window_opens_at: window.opensAt,
          window_closes_at: window.closesAt,
          cohort_size: cohort.members.length,
          published_by: actorId,
          assignment_ref: assignmentRef,
          intent_id: dto.intent_id,
          request_digest: digest,
        },
      });
      await tx.lms_quiz_cohort_members.createMany({
        data: cohort.members.map((m) => ({
          tenant_id: tenantId,
          organization_id: organizationId,
          publication_id: publication.id,
          learner_id: m.learnerId,
          enrolment_ref: m.enrolmentRef,
          operation_id: LMS_OPERATION.quizPublish,
        })),
      });
      await writeLmsQuizAudit(
        tx,
        tenantId,
        actorId,
        'lms.quiz.published',
        'lms_quiz_publication',
        publication.id,
        {
          quiz_id: quizId,
          version_no: versionNo,
          cohort_size: cohort.members.length,
        },
      );
      return toPublicationDto(publication);
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw staleBase(
        'Another publication of this version won. Reload and try again.',
      );
    }
    throw error;
  }
}
