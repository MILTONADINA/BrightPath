import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { LmsQuizJourneyController } from './lms-quiz-journey.controller';
import { LmsQuizJourneyAttemptController } from './lms-quiz-journey-attempt.controller';
import { LmsQuizJourneyPublishService } from './lms-quiz-journey-publish.service';
import { LmsQuizJourneyReadService } from './lms-quiz-journey-read.service';
import { LmsQuizJourneyAttemptService } from './lms-quiz-journey-attempt.service';
import { LmsQuizJourneyAnswerService } from './lms-quiz-journey-answer.service';
import { LmsQuizJourneyStaffService } from './lms-quiz-journey-staff.service';
import {
  LMS_ACCOMMODATION_SOURCE,
  LMS_ANSWER_STORE,
  LMS_QUIZ_CAPABILITY_GRANTS,
  LMS_QUIZ_DRAFT_SOURCE,
  UnboundLmsAccommodationSource,
  UnboundLmsAnswerStore,
  UnboundLmsQuizDraftSource,
} from './lms-quiz-journey-ports';

import { NamedLmsQuizJourneyGrants } from './named-lms-quiz-journey-grants';
/**
 * BPB-LMS-QUIZ-JOURNEY (feature 70). The ports to the quiz model (feature 71), the
 * accommodation partition and the capability grant source are bound to fail-closed adapters
 * until their owners supply real ones; rebind them here, never in the services.
 */
@Module({
  imports: [PrismaModule],
  controllers: [LmsQuizJourneyController, LmsQuizJourneyAttemptController],
  providers: [
    LmsQuizJourneyPublishService,
    LmsQuizJourneyReadService,
    LmsQuizJourneyAttemptService,
    LmsQuizJourneyAnswerService,
    LmsQuizJourneyStaffService,
    { provide: LMS_QUIZ_DRAFT_SOURCE, useClass: UnboundLmsQuizDraftSource },
    { provide: LMS_ANSWER_STORE, useClass: UnboundLmsAnswerStore },
    {
      provide: LMS_ACCOMMODATION_SOURCE,
      useClass: UnboundLmsAccommodationSource,
    },
    {
      provide: LMS_QUIZ_CAPABILITY_GRANTS,
      useClass: NamedLmsQuizJourneyGrants,
    },
  ],
})
export class LmsQuizJourneyModule {}
