import { Module } from '@nestjs/common';
import { AssessmentsController } from './assessments.controller';
import { AssessmentsReadController } from './assessments-read.controller';
import { AssessmentsService } from './assessments.service';
import { AssessmentsGradesService } from './assessments-grades.service';
import { PrismaModule } from '../prisma/prisma.module';
import { LmsQuizJourneyModule } from './lms-quiz-journey.module';
import { LmsQuizModelController } from './lms-quiz-model.controller';
import { LmsQuizKeysController } from './lms-quiz-keys.controller';
import { LmsQuizAttemptsController } from './lms-quiz-attempts.controller';
import { LmsQuizAuthoringService } from './lms-quiz-authoring.service';
import { LmsQuizQuestionsService } from './lms-quiz-questions.service';
import { LmsQuizKeysService } from './lms-quiz-keys.service';
import { LmsQuizAttemptsService } from './lms-quiz-attempts.service';
import {
  LMS_QUIZ_AUTHORITY_VERSIONS,
  LMS_QUIZ_CAPABILITY_GRANTS,
} from './lms-quiz-model-ports';
import { NamedLmsQuizModelGrants } from './named-lms-quiz-model-grants';
import { TeachingAssignmentQuizVersions } from './teaching-assignment-quiz-versions';

@Module({
  imports: [PrismaModule, LmsQuizJourneyModule],
  controllers: [
    AssessmentsController,
    AssessmentsReadController,
    LmsQuizModelController,
    LmsQuizKeysController,
    LmsQuizAttemptsController,
  ],
  providers: [
    AssessmentsService,
    AssessmentsGradesService,
    LmsQuizAuthoringService,
    LmsQuizQuestionsService,
    LmsQuizKeysService,
    LmsQuizAttemptsService,
    // BPB-LMS-QUIZ-MODEL: a named school grant, and the teaching assignment.
    {
      provide: LMS_QUIZ_CAPABILITY_GRANTS,
      useClass: NamedLmsQuizModelGrants,
    },
    {
      provide: LMS_QUIZ_AUTHORITY_VERSIONS,
      useClass: TeachingAssignmentQuizVersions,
    },
  ],
  exports: [AssessmentsService],
})
export class AssessmentsModule {}
