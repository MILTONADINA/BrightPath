import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { Module } from '@nestjs/common';
import { AcademicPublicationPolicyController } from './academic-publication-policy.controller';
import { AcademicPublicationPolicyService } from './academic-publication-policy.service';
import { AcademicPublicationAwaitingController } from './academic-publication-awaiting.controller';
import { AcademicPublicationAppealsController } from './academic-publication-appeals.controller';
import { AcademicPublicationBulkController } from './academic-publication-bulk.controller';
import { AcademicPublicationGradesController } from './academic-publication-grades.controller';
import { AcademicPublicationDraftAssessmentsController } from './academic-publication-draft-assessments.controller';
import { AcademicPublicationPublicationController } from './academic-publication-publication.controller';
import { AcademicPublicationReadsController } from './academic-publication-reads.controller';
import { AcademicPublicationReviewsController } from './academic-publication-reviews.controller';
import { GradeAwaitingPublicationService } from './grade-awaiting-publication.service';
import { GradeAppealService } from './grade-appeal.service';
import { GradeBulkDraftService } from './grade-bulk-draft.service';
import { GradeCorrectionService } from './grade-correction.service';
import { GradeDraftService } from './grade-draft.service';
import { GradePublicationService } from './grade-publication.service';
import { GradePublishedReadService } from './grade-published-read.service';
import { GradeReviewQueueService } from './grade-review-queue.service';
import { GradeReviewService } from './grade-review.service';
import { GradeSubmissionService } from './grade-submission.service';

/** Feature 01: versioned grade lifecycle and attendance bulk denial. */
@Module({
  imports: [ApproverGrantsModule],
  controllers: [
    AcademicPublicationPolicyController,
    AcademicPublicationGradesController,
    AcademicPublicationDraftAssessmentsController,
    AcademicPublicationReviewsController,
    AcademicPublicationReadsController,
    AcademicPublicationAwaitingController,
    AcademicPublicationPublicationController,
    AcademicPublicationAppealsController,
    AcademicPublicationBulkController,
  ],
  providers: [
    AcademicPublicationPolicyService,
    GradeDraftService,
    GradeSubmissionService,
    GradeReviewService,
    GradePublicationService,
    GradeCorrectionService,
    GradeAppealService,
    GradeBulkDraftService,
    GradePublishedReadService,
    GradeAwaitingPublicationService,
    GradeReviewQueueService,
  ],
})
export class AcademicPublicationModule {}
