import { Module } from '@nestjs/common';
import { GradesService } from './grades.service';
import { GradesCrudService } from './grades-crud.service';
import { GradesReadsService } from './grades-reads.service';
import { GradesTranscriptService } from './grades-transcript.service';
import { GradesUpsertService } from './grades-upsert.service';
import { GradesAssessmentsService } from './grades-assessments.service';
import { GradesAssessmentsListService } from './grades-assessments-list.service';
import { GradesAssessmentDetailService } from './grades-assessment-detail.service';
import { GradesAssessmentsWorkflowService } from './grades-assessments-workflow.service';
import { GradesReportsService } from './grades-reports.service';
import { GradesGradingService } from './grades-grading.service';
import { GradesStudentReportService } from './grades-student-report.service';
import { GradesStudentStatsService } from './grades-student-stats.service';
import { GradesOwnershipService } from './grades-ownership.service';
import { GradesTeacherResolverService } from './grades-teacher-resolver.service';
import { GradesTeacherStatsService } from './grades-teacher-stats.service';
import { GradesTeacherPerformanceService } from './grades-teacher-performance.service';
import { GradesController } from './grades.controller';
import { GradesReadController } from './grades-read.controller';
import { GradesAssessmentReadsController } from './grades-assessment-reads.controller';
import { GradesAssessmentReadsService } from './grades-assessment-reads.service';
import { GradesTeacherStatsController } from './grades-teacher-stats.controller';
import { GradesStudentReportController } from './grades-student-report.controller';
import { GradesWorkflowController } from './grades-workflow.controller';
import { GradesReportsController } from './grades-reports.controller';
import { GradesVerificationController } from './grades-verification.controller';
import { GradesScaleController } from './grades-scale.controller';
import { GradesGradingScaleController } from './grades-grading-scale.controller';
import { GradesGradingScaleService } from './grades-grading-scale.service';
import { GradesAcademicReportsController } from './grades-academic-reports.controller';
import { GradesAcademicReportsService } from './grades-academic-reports.service';
import { GradesEnrollmentsController } from './grades-enrollments.controller';
import { GradesEnrollmentsService } from './grades-enrollments.service';
import { GradesAcademicStandingController } from './grades-academic-standing.controller';
import { GradesAcademicStandingService } from './grades-academic-standing.service';
import { PrismaModule } from '../prisma/prisma.module';
import { GradesAssessmentsController } from './assessments/assessments.controller';
import { AssessmentsListController } from './assessments/assessments-list.controller';
import { GradesStatsController } from './grades-stats.controller';
import { RubricsController } from './rubrics.controller';
import { RubricsScoringController } from './rubrics-scoring.controller';
import { RubricsService } from './rubrics.service';
import { RubricsWriteService } from './rubrics-write.service';
import { RubricsScoringService } from './rubrics-scoring.service';
import { GradesRevisionController } from './grades-revision.controller';
import { GradesRevisionService } from './grades-revision.service';
import { GradesRevisionDecisionService } from './grades-revision-decision.service';
import { TranscriptDeliveryController } from './transcript-delivery.controller';
import { TranscriptDeliveryService } from './transcript-delivery.service';
import { TranscriptLabelController } from './transcript-label.controller';
import { TranscriptLabelService } from './transcript-label.service';
import { TranscriptDisclosureController } from './transcript-disclosure.controller';
import { TranscriptDisclosureService } from './transcript-disclosure.service';
import { GpaRuleController } from './gpa-rule.controller';
import { GpaRuleService } from './gpa-rule.service';
import { TranscriptIssuerController } from './transcript-issuer.controller';
import { TranscriptIssuerSchemaService } from './transcript-issuer-schema.service';
import { TranscriptDocumentService } from './transcript-document.service';
import { TranscriptFeeController } from './transcript-fee.controller';
import { TranscriptFeeService } from './transcript-fee.service';
import { SupportGrantController } from './support-grant.controller';
import { SupportGrantService } from './support-grant.service';
import { SupportPlanService } from './support-plan.service';
import { TranscriptFeeAccessService } from './transcript-fee-access.service';
import { TranscriptRecognitionController } from './transcript-recognition.controller';
import { TranscriptRecognitionService } from './transcript-recognition.service';
import { TranscriptRecognitionReadService } from './transcript-recognition-read.service';
import { GradingScaleVersionController } from './grading-scale-version.controller';
import { GradingScaleVersionService } from './grading-scale-version.service';
import { TranscriptReadinessController } from './transcript-readiness.controller';
import { TranscriptReadinessService } from './transcript-readiness.service';
import { ResultMappingController } from './result-mapping.controller';
import { ResultMappingService } from './result-mapping.service';
import { AcademicStandingDecisionController } from './academic-standing-decision.controller';
import { AcademicStandingDecisionService } from './academic-standing-decision.service';
import { AwardProjectionController } from './award-projection.controller';
import { AwardProjectionService } from './award-projection.service';
import { AcademicStandingAppealController } from './academic-standing-appeal.controller';
import { AcademicStandingAppealService } from './academic-standing-appeal.service';
import { TranscriptActivationEvidenceController } from './transcript-activation-evidence.controller';
import { TranscriptActivationEvidenceService } from './transcript-activation-evidence.service';
import { GpaProjectionController } from './gpa-projection.controller';
import { GpaProjectionService } from './gpa-projection.service';
import { EnrollmentPublicationController } from './enrollment-publication.controller';
import { EnrollmentPublicationService } from './enrollment-publication.service';
import { TranscriptIssuerKeyController } from './transcript-issuer-key.controller';
import { TranscriptIssuerKeyService } from './transcript-issuer-key.service';
import { TranscriptVerifyController } from './transcript-verify.controller';
import { TranscriptVerifyService } from './transcript-verify.service';
import { TranscriptIssuanceController } from './transcript-issuance.controller';
import { TranscriptMoveGuard } from './request-queue/move.guard';
import { OwnTranscriptRequestsController } from './request-queue/own.controller';
import { TranscriptRequestMoveController } from './request-queue/move.controller';
import { TranscriptRequestQueueController } from './request-queue/queue.controller';
import { TranscriptRequestMoveService } from './request-queue/move.service';
import { TranscriptRequestQueueService } from './request-queue/queue.service';
import { TranscriptIssuanceService } from './transcript-issuance.service';
import { TranscriptIssuanceRecordController } from './transcript-issuance-record.controller';
import { TranscriptIssuanceRecordService } from './transcript-issuance-record.service';
import { TranscriptRetrievalController } from './transcript-retrieval.controller';
import { TranscriptRetrievalService } from './transcript-retrieval.service';
import { TranscriptCustodyService } from './transcript-custody.service';
import {
  TRANSCRIPT_SIGNER,
  UnconfiguredTranscriptSigner,
} from './transcript-signer.adapter';

@Module({
  imports: [PrismaModule],
  controllers: [
    GradesController,
    GradesReadController,
    GradesAssessmentReadsController,
    GradesStudentReportController,
    GradesWorkflowController,
    GradesReportsController,
    GradesVerificationController,
    GradesStatsController,
    AssessmentsListController,
    GradesAssessmentsController,
    RubricsController,
    RubricsScoringController,
    GradesTeacherStatsController,
    GradesScaleController,
    GradesGradingScaleController,
    GradesAcademicReportsController,
    GradesEnrollmentsController,
    GradesAcademicStandingController,
    GradesRevisionController,
    TranscriptDeliveryController,
    TranscriptLabelController,
    TranscriptDisclosureController,
    GpaRuleController,
    TranscriptIssuerController,
    TranscriptFeeController,
    TranscriptRecognitionController,
    SupportGrantController,
    GradingScaleVersionController,
    TranscriptReadinessController,
    ResultMappingController,
    AcademicStandingDecisionController,
    AwardProjectionController,
    AcademicStandingAppealController,
    TranscriptActivationEvidenceController,
    GpaProjectionController,
    EnrollmentPublicationController,
    TranscriptIssuerKeyController,
    TranscriptVerifyController,
    TranscriptIssuanceController,
    TranscriptRequestQueueController,
    TranscriptRequestMoveController,
    OwnTranscriptRequestsController,
    TranscriptIssuanceRecordController,
    TranscriptRetrievalController,
  ],
  providers: [
    TranscriptRequestQueueService,
    TranscriptRequestMoveService,
    TranscriptMoveGuard,
    GradesService,
    GradesAssessmentReadsService,
    GradesTeacherResolverService,
    GradesTeacherStatsService,
    GradesTeacherPerformanceService,
    GradesCrudService,
    GradesReadsService,
    GradesStudentReportService,
    GradesStudentStatsService,
    GradesOwnershipService,
    GradesTranscriptService,
    GradesUpsertService,
    GradesAssessmentsService,
    GradesAssessmentsListService,
    GradesAssessmentDetailService,
    GradesAssessmentsWorkflowService,
    GradesReportsService,
    GradesGradingService,
    GradesGradingScaleService,
    RubricsService,
    RubricsWriteService,
    RubricsScoringService,
    GradesAcademicReportsService,
    GradesEnrollmentsService,
    GradesAcademicStandingService,
    GradesRevisionService,
    GradesRevisionDecisionService,
    TranscriptDeliveryService,
    TranscriptLabelService,
    TranscriptDisclosureService,
    GpaRuleService,
    TranscriptIssuerSchemaService,
    TranscriptDocumentService,
    TranscriptFeeService,
    TranscriptFeeAccessService,
    SupportGrantService,
    SupportPlanService,
    TranscriptRecognitionService,
    TranscriptRecognitionReadService,
    GradingScaleVersionService,
    TranscriptReadinessService,
    ResultMappingService,
    AcademicStandingDecisionService,
    AwardProjectionService,
    AcademicStandingAppealService,
    TranscriptActivationEvidenceService,
    GpaProjectionService,
    EnrollmentPublicationService,
    TranscriptIssuerKeyService,
    TranscriptVerifyService,
    TranscriptIssuanceService,
    TranscriptIssuanceRecordService,
    TranscriptRetrievalService,
    TranscriptCustodyService,
    { provide: TRANSCRIPT_SIGNER, useClass: UnconfiguredTranscriptSigner },
  ],
  exports: [GradesService],
})
export class GradesModule {}
