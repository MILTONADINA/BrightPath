import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  authorizeAttempt,
  computeBaseDeadline,
} from '../common/graph-lms-quiz-journey-policy-helper';
import type { LmsAccommodationSource } from './lms-quiz-journey-ports';
import {
  LMS_ATTEMPT_SELECT,
  assertLmsSchoolInScope,
  assertSameIntentDigest,
  attemptRefused,
  lmsQuizNotFound,
  lmsRequestDigest,
  parseQuestionSnapshot,
  toAttemptDto,
  writeLmsQuizAudit,
} from './lms-quiz-journey.helper';
import {
  findCurrentRelationship,
  loadAttempt,
  loadPublication,
  resolveCallerLearnerId,
} from './lms-quiz-journey-attempt.helper';
import type {
  LmsQuizJourneyAttemptDto,
  LmsQuizJourneyStartDto,
} from './dto/lms-quiz-journey.dto';

export async function startLmsAttempt(
  prisma: PrismaService,
  accommodations: LmsAccommodationSource,
  userId: string,
  quizId: string,
  dto: LmsQuizJourneyStartDto,
  scope: ActorOrganizationScope | undefined,
  tenantId: string,
): Promise<LmsQuizJourneyAttemptDto> {
  const organizationId = dto.organization_id;
  assertLmsSchoolInScope(scope, organizationId);
  const digest = lmsRequestDigest({
    op: 'lms.attempt.start',
    userId,
    quizId,
    organizationId,
    version: dto.version,
  });
  return prisma.$transaction(async (tx) => {
    const learnerId = await resolveCallerLearnerId(
      tx,
      tenantId,
      organizationId,
      userId,
    );
    if (!learnerId) throw lmsQuizNotFound();
    const replay = await tx.lms_attempt_authorizations.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        intent_id: dto.intent_id,
      },
      select: { attempt_id: true, learner_id: true, request_digest: true },
    });
    if (replay) {
      if (replay.learner_id !== learnerId) throw lmsQuizNotFound();
      assertSameIntentDigest(replay.request_digest, digest);
      const attempt = await loadAttempt(
        tx,
        tenantId,
        organizationId,
        replay.attempt_id,
      );
      const pub = await loadPublication(
        tx,
        tenantId,
        organizationId,
        attempt.publication_id,
      );
      return toAttemptDto(
        attempt,
        new Date(),
        parseQuestionSnapshot(pub.question_snapshot),
      );
    }
    const publication = await tx.lms_quiz_publications.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        quiz_id: quizId,
      },
      orderBy: { version_no: 'desc' },
    });
    if (!publication) throw lmsQuizNotFound();
    const [member, relationshipRef, attemptsUsed, active] = await Promise.all([
      tx.lms_quiz_cohort_members.findFirst({
        where: {
          tenant_id: tenantId,
          organization_id: organizationId,
          publication_id: publication.id,
          learner_id: learnerId,
        },
        select: { id: true },
      }),
      findCurrentRelationship(
        tx,
        tenantId,
        organizationId,
        learnerId,
        publication.class_section_id,
      ),
      tx.lms_attempt_timing.count({
        where: {
          tenant_id: tenantId,
          organization_id: organizationId,
          publication_id: publication.id,
          learner_id: learnerId,
        },
      }),
      tx.lms_attempt_timing.count({
        where: {
          tenant_id: tenantId,
          organization_id: organizationId,
          publication_id: publication.id,
          learner_id: learnerId,
          status: 'in_progress',
        },
      }),
    ]);
    const now = new Date();
    const verdict = authorizeAttempt({
      now,
      opensAt: publication.window_opens_at,
      closesAt: publication.window_closes_at,
      publishedVersionNo: publication.version_no,
      requestedVersionNo: dto.version,
      relationshipCurrent: relationshipRef !== null,
      inCohort: member !== null,
      allowance: publication.attempt_allowance,
      attemptsUsed,
      hasActiveAttempt: active > 0,
    });
    if (!verdict.ok) throw attemptRefused(verdict.refusal);
    const accommodation = await accommodations.currentFor(
      tx,
      { tenantId, organizationId },
      learnerId,
      publication.id,
    );
    const deadline = computeBaseDeadline({
      serverStartedAt: now,
      durationSeconds: publication.duration_seconds,
      accommodationExtraSeconds: accommodation?.extraSeconds ?? 0,
      windowClosesAt: publication.window_closes_at,
      capAtWindowClose: publication.cap_at_window_close,
    });
    const attemptId = randomUUID();
    await tx.lms_attempt_authorizations.create({
      data: {
        tenant_id: tenantId,
        organization_id: organizationId,
        attempt_id: attemptId,
        publication_id: publication.id,
        learner_id: learnerId,
        attempt_no: verdict.attemptNo,
        relationship_ref: relationshipRef as string,
        accommodation_version_id: accommodation?.versionId ?? null,
        allowance_remaining: verdict.allowanceRemaining,
        decided_at: now,
        intent_id: dto.intent_id,
        request_digest: digest,
      },
    });
    const attempt = await tx.lms_attempt_timing.create({
      data: {
        id: attemptId,
        tenant_id: tenantId,
        organization_id: organizationId,
        publication_id: publication.id,
        learner_id: learnerId,
        attempt_no: verdict.attemptNo,
        status: 'in_progress',
        server_started_at: now,
        base_deadline_at: deadline,
        server_deadline_at: deadline,
      },
      select: LMS_ATTEMPT_SELECT,
    });
    await writeLmsQuizAudit(
      tx,
      tenantId,
      userId,
      'lms.attempt.started',
      'lms_attempt',
      attemptId,
      {
        publication_id: publication.id,
        attempt_no: verdict.attemptNo,
      },
    );
    return toAttemptDto(
      attempt,
      now,
      parseQuestionSnapshot(publication.question_snapshot),
    );
  });
}
