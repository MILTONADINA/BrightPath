import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  LMS_QUIZ_CAPABILITY_GRANTS,
  LMS_QUIZ_DRAFT_SOURCE,
  type LmsQuizCapabilityGrants,
  type LmsQuizDraftSource,
} from './lms-quiz-journey-ports';
import type {
  LmsQuizJourneyPublicationDto,
  LmsQuizJourneyPublishDto,
} from './dto/lms-quiz-journey.dto';
import { publishLmsQuiz } from './lms-quiz-journey-publish-write.helper';

/**
 * US-70.1 / FR-001 (BP-BLUEPRINT-0657-001): publish one immutable quiz version to the
 * server-derived cohort. Every failing readiness reason is reported together (422); a refusal
 * is raised inside the transaction so nothing (no version, no cohort, no attempt) is written.
 */
@Injectable()
export class LmsQuizJourneyPublishService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(LMS_QUIZ_DRAFT_SOURCE) private readonly drafts: LmsQuizDraftSource,
    @Inject(LMS_QUIZ_CAPABILITY_GRANTS)
    private readonly grants: LmsQuizCapabilityGrants,
  ) {}

  async publish(
    actorId: string,
    quizId: string,
    dto: LmsQuizJourneyPublishDto,
    scope: ActorOrganizationScope | undefined,
    tenantId: string,
  ): Promise<LmsQuizJourneyPublicationDto> {
    return publishLmsQuiz(
      this.prisma,
      this.drafts,
      this.grants,
      actorId,
      quizId,
      dto,
      scope,
      tenantId,
    );
  }
}
