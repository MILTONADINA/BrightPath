import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  LMS_ACCOMMODATION_SOURCE,
  LMS_QUIZ_CAPABILITY_GRANTS,
  type LmsAccommodationSource,
  type LmsQuizCapabilityGrants,
} from './lms-quiz-journey-ports';
import {
  assertLmsSchoolInScope,
  parseQuestionSnapshot,
  toAttemptDto,
} from './lms-quiz-journey.helper';
import {
  assertStaffAuthority,
  loadAttempt,
  loadPublication,
  resolveCallerLearnerId,
} from './lms-quiz-journey-attempt.helper';
import { signalIfIndeterminate } from './lms-quiz-journey-signals.helper';
import type {
  LmsQuizJourneyAttemptDto,
  LmsQuizJourneyStartDto,
} from './dto/lms-quiz-journey.dto';
import { startLmsAttempt } from './lms-quiz-journey-attempt-start.helper';

/**
 * US-70.2 / FR-002 (BP-BLUEPRINT-0658-001): authorize and start a timed attempt, and read its
 * state (the reconnect/heartbeat read). Server time is the only clock in every decision.
 */
@Injectable()
export class LmsQuizJourneyAttemptService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(LMS_ACCOMMODATION_SOURCE)
    private readonly accommodations: LmsAccommodationSource,
    @Inject(LMS_QUIZ_CAPABILITY_GRANTS)
    private readonly grants: LmsQuizCapabilityGrants,
  ) {}

  async start(
    userId: string,
    quizId: string,
    dto: LmsQuizJourneyStartDto,
    scope: ActorOrganizationScope | undefined,
    tenantId: string,
  ): Promise<LmsQuizJourneyAttemptDto> {
    return startLmsAttempt(
      this.prisma,
      this.accommodations,
      userId,
      quizId,
      dto,
      scope,
      tenantId,
    );
  }

  /** State and server time; the owning learner or authorized staff of that class only. */
  async get(
    userId: string,
    attemptId: string,
    organizationId: string,
    scope: ActorOrganizationScope | undefined,
    tenantId: string,
  ): Promise<LmsQuizJourneyAttemptDto> {
    assertLmsSchoolInScope(scope, organizationId);
    const attempt = await loadAttempt(
      this.prisma,
      tenantId,
      organizationId,
      attemptId,
    );
    const publication = await loadPublication(
      this.prisma,
      tenantId,
      organizationId,
      attempt.publication_id,
    );
    signalIfIndeterminate(attempt, new Date(), 'observed');
    const learnerId = await resolveCallerLearnerId(
      this.prisma,
      tenantId,
      organizationId,
      userId,
    );
    if (learnerId === attempt.learner_id) {
      return toAttemptDto(
        attempt,
        new Date(),
        parseQuestionSnapshot(publication.question_snapshot),
      );
    }
    await assertStaffAuthority(
      this.prisma,
      this.grants,
      'lms.quiz.attempts_read',
      tenantId,
      organizationId,
      userId,
      publication,
    );
    return toAttemptDto(attempt, new Date());
  }
}
