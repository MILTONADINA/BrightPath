import { Module } from '@nestjs/common';
import { AssignmentsService } from './assignments.service';
import { AssignmentsController } from './assignments.controller';
import { AssignmentsAdminController } from './assignments-admin.controller';
import { AssignmentFilesController } from './assignment-files.controller';
import { AssignmentFilesService } from './assignment-files.service';
import { AssignmentFileUploadsController } from './assignment-file-uploads.controller';
import { AssignmentFileUploadsService } from './assignment-file-uploads.service';
import { AssignmentSubmissionsController } from './assignment-submissions.controller';
import { AssignmentSubmissionsService } from './assignment-submissions.service';
import { AssignmentSubmissionsReadController } from './assignment-submissions-read.controller';
import { AssignmentSubmissionsReadService } from './assignment-submissions-read.service';
import { AssignmentRemindersController } from './assignment-reminders.controller';
import { AssignmentRemindersService } from './assignment-reminders.service';
import { PrismaModule } from '../prisma/prisma.module';
import { LmsAssignmentJourneyController } from './lms-assignment-journey.controller';
import { LmsAssignmentJourneyResultsController } from './journey/lms-assignment-journey-results.controller';
import { LmsAssignmentJourneyLearnerController } from './journey/lms-assignment-journey-learner.controller';
import { LmsAssignmentPublicationService } from './journey/lms-assignment-publication.service';
import { LmsAssignmentLearnerReadService } from './journey/lms-assignment-learner-read.service';
import { LmsAssignmentResultService } from './journey/lms-assignment-result.service';
import { LmsAssignmentLatenessReviewService } from './journey/lms-assignment-lateness-review.service';
import { LmsAssignmentGraderList } from './journey/lms-assignment-grader-list.helper';
import { LmsAssignmentDeliveryRetry } from './journey/lms-assignment-delivery-retry.helper';
import { LmsAssignmentLatenessFacts } from './journey/lms-assignment-lateness-facts.helper';
import { LmsAssignmentJourneyLatenessController } from './journey/lms-assignment-journey-lateness.controller';
import {
  LMS_JOURNEY_PROFILE_RESOLVER,
  LmsJourneyAdmissionGuard,
  LmsAssignmentLegacyPathDeniedGuard,
} from './journey/lms-assignment-journey-admission.guard';
import {
  DisabledJourneyFileStatePort,
  LMS_JOURNEY_FILE_STATE_PORT,
} from './journey/lms-assignment-file-state.port';

@Module({
  imports: [PrismaModule],
  controllers: [
    AssignmentsController,
    AssignmentsAdminController,
    AssignmentFilesController,
    AssignmentFileUploadsController,
    AssignmentSubmissionsController,
    AssignmentSubmissionsReadController,
    AssignmentRemindersController,
    LmsAssignmentJourneyController,
    LmsAssignmentJourneyResultsController,
    LmsAssignmentJourneyLearnerController,
    LmsAssignmentJourneyLatenessController,
  ],
  providers: [
    AssignmentsService,
    AssignmentFilesService,
    AssignmentFileUploadsService,
    AssignmentSubmissionsService,
    AssignmentSubmissionsReadService,
    AssignmentRemindersService,
    LmsAssignmentPublicationService,
    LmsAssignmentLearnerReadService,
    LmsAssignmentResultService,
    LmsAssignmentLatenessReviewService,
    LmsAssignmentGraderList,
    LmsAssignmentDeliveryRetry,
    LmsAssignmentLatenessFacts,
    LmsJourneyAdmissionGuard,
    LmsAssignmentLegacyPathDeniedGuard,
    // No signed release profile exists (ADR-007 Proposed): the journey stays disabled.
    { provide: LMS_JOURNEY_PROFILE_RESOLVER, useValue: () => undefined },
    {
      provide: LMS_JOURNEY_FILE_STATE_PORT,
      useClass: DisabledJourneyFileStatePort,
    },
  ],
  exports: [
    AssignmentsService,
    LmsJourneyAdmissionGuard,
    LMS_JOURNEY_PROFILE_RESOLVER,
  ],
})
export class AssignmentsModule {}
