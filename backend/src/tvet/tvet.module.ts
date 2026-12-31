import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { FamilyRouteAdmissionMiddleware } from '../common/family-route-admission.middleware';
import { ACTIVE_RELEASE_PROFILE_PROVIDER } from '../common/active-release-profile';
import { TvetController } from './tvet.controller';
import { TvetAssessmentsController } from './tvet-assessments.controller';
import { TvetAttachmentsController } from './tvet-attachments.controller';
import { TvetAttachmentTransitionsController } from './tvet-attachment-transitions.controller';
import { TvetPlacementEvidenceController } from './tvet-placement-evidence.controller';
import { TvetPlacementEvidenceService } from './tvet-placement-evidence.service';
import { TvetPlacementConflictController } from './tvet-placement-conflict.controller';
import { TvetPlacementConflictService } from './tvet-placement-conflict.service';
import { TvetLogbookAttestController } from './tvet-logbook-attest.controller';
import { TvetLogbookAttestService } from './tvet-logbook-attest.service';
import { TvetPlacementSupervisionController } from './tvet-placement-supervision.controller';
import { TvetPlacementSupervisionService } from './tvet-placement-supervision.service';
import { PlacementGrantSource } from './tvet-placement-capability.guard';
import { StoredPlacementGrantSource } from './tvet-stored-placement-grants.helper';
import { TvetPlacementAssessmentSchemaController } from './tvet-placement-assessment-schema.controller';
import { TvetPlacementAssessmentSchemaService } from './tvet-placement-assessment-schema.service';
import { TvetPlacementAssessmentController } from './tvet-placement-assessment.controller';
import { TvetPlacementAssessmentService } from './tvet-placement-assessment.service';
import { TvetPlacementOutcomeController } from './tvet-placement-outcome.controller';
import { TvetPlacementOutcomeService } from './tvet-placement-outcome.service';
import { TvetPlacementResultController } from './tvet-placement-result.controller';
import { TvetPlacementResultAppealController } from './tvet-placement-result-appeal.controller';
import { TvetPlacementResultService } from './tvet-placement-result.service';
import {
  PlacementAppealPolicySource,
  UnconfiguredPlacementAppealPolicySource,
} from './tvet-placement-result-policy';
import { TvetPlacementCaseController } from './tvet-placement-case.controller';
import { TvetPlacementCaseService } from './tvet-placement-case.service';
import { TvetLogbookSyncController } from './tvet-logbook-sync.controller';
import { TvetLogbookSyncService } from './tvet-logbook-sync.service';
import {
  PlacementOfflineBoundsSource,
  UndecidedPlacementOfflineBoundsSource,
} from './tvet-logbook-sync-bounds';
import { TvetSupervisorViewController } from './tvet-supervisor-view.controller';
import { TvetSupervisorViewService } from './tvet-supervisor-view.service';
import { TvetLogbookEvidenceController } from './tvet-logbook-evidence.controller';
import { TvetLogbookEvidenceService } from './tvet-logbook-evidence.service';
import { TvetLogbookController } from './tvet-logbook.controller';
import { TvetLogbookEntriesController } from './tvet-logbook-entries.controller';
import { TvetIndustryController } from './tvet-industry.controller';
import { TvetIndustryReportingController } from './tvet-industry-reporting.controller';
import { TvetUnitInstructorController } from './tvet-unit-instructor.controller';
import { TvetEquipmentController } from './tvet-equipment.controller';
import { TvetService } from './tvet.service';
import { TvetEquipmentService } from './tvet-equipment.service';
import { TvetUnitInstructorService } from './tvet-unit-instructor.service';
import { TvetLogbookService } from './tvet-logbook.service';
import { TvetLogbookEntriesService } from './tvet-logbook-entries.service';
import { TvetCompetencyService } from './tvet-competency.service';
import { TvetAssessmentsService } from './tvet-assessments.service';
import { TvetAttachmentsService } from './tvet-attachments.service';
import { TvetIndustryFacade } from './tvet-industry.facade';
import { TvetIndustryService } from './tvet-industry.service';
import { TvetTradesService } from './tvet-trades.service';
import { TvetStatsService } from './tvet-stats.service';
import { PrismaModule } from '../prisma/prisma.module';
import { TvetStatsController } from './tvet-stats.controller';
import { TvetCompetencyUnitsController } from './tvet-competency-units.controller';
import { TvetCompetencyAttemptsController } from './tvet-competency-attempts.controller';
import { TvetCompetencyAccommodationsController } from './tvet-competency-accommodations.controller';
import { TvetAccommodationRequestsController } from './tvet-accommodation-requests.controller';
import { TvetAccommodationChoicesController } from './tvet-accommodation-choices.controller';
import { TvetAccommodationAssignedController } from './tvet-accommodation-assigned.controller';
import { TvetAccommodationRequestsService } from './competency/tvet-accommodation-requests.service';
import { TvetAccommodationChoicesService } from './competency/tvet-accommodation-choices.service';
import { TvetAccommodationGrantGuard } from './competency/tvet-accommodation-grant.guard';
import { TvetCompetencyAwardsController } from './tvet-competency-awards.controller';
import { TvetCompetencyUnitsService } from './competency/tvet-competency-units.service';
import { TvetCompetencyAttemptsService } from './competency/tvet-competency-attempts.service';
import { TvetCompetencyProgressService } from './competency/tvet-competency-progress.service';
import { TvetCompetencyAwardsService } from './competency/tvet-competency-awards.service';
import { TvetCompetencyOutcomesService } from './competency/tvet-competency-outcomes.service';
import { TvetCompetencyAccommodationsService } from './competency/tvet-competency-accommodations.service';
import { TvetCompetencyProgrammeReferencesService } from './competency/tvet-competency-programme-references.service';
import { TvetCompetencyProgrammesController } from './tvet-competency-programmes.controller';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { TvetAssessorQualificationController } from './tvet-assessor-qualification.controller';
import { TvetPlacementRecordController } from './tvet-placement-record.controller';
import {
  TVET_PRODUCER_APPROVERS,
  TvetGovernedProducersService,
} from './competency/tvet-governed-producers.service';
import { tvetProducerApprovers } from './competency/tvet-producer-approvers.binding';
import { TvetCompetencyGrantGuard } from './competency/tvet-competency-grant.guard';

const TVET_CONTROLLERS = [
  TvetController,
  TvetAssessmentsController,
  TvetStatsController,
  TvetAttachmentsController,
  TvetAttachmentTransitionsController,
  TvetPlacementEvidenceController,
  TvetPlacementConflictController,
  TvetLogbookAttestController,
  TvetPlacementSupervisionController,
  TvetPlacementAssessmentSchemaController,
  TvetPlacementAssessmentController,
  TvetPlacementOutcomeController,
  TvetPlacementResultController,
  TvetPlacementResultAppealController,
  TvetPlacementCaseController,
  TvetLogbookSyncController,
  TvetSupervisorViewController,
  TvetLogbookEvidenceController,
  TvetLogbookController,
  TvetLogbookEntriesController,
  TvetIndustryController,
  TvetIndustryReportingController,
  TvetUnitInstructorController,
  TvetEquipmentController,
  TvetCompetencyUnitsController,
  TvetCompetencyAttemptsController,
  TvetCompetencyAccommodationsController,
  TvetAccommodationRequestsController,
  TvetAccommodationChoicesController,
  TvetAccommodationAssignedController,
  TvetCompetencyAwardsController,
  TvetCompetencyProgrammesController,
  TvetAssessorQualificationController,
  TvetPlacementRecordController,
];

@Module({
  imports: [PrismaModule, ApproverGrantsModule],
  controllers: [...TVET_CONTROLLERS],
  providers: [
    TvetCompetencyGrantGuard,
    TvetService,
    TvetLogbookService,
    TvetLogbookEntriesService,
    TvetCompetencyService,
    TvetAssessmentsService,
    TvetAttachmentsService,
    TvetPlacementEvidenceService,
    TvetPlacementConflictService,
    TvetLogbookAttestService,
    TvetPlacementSupervisionService,
    TvetPlacementAssessmentSchemaService,
    TvetPlacementAssessmentService,
    TvetPlacementOutcomeService,
    TvetPlacementResultService,
    {
      provide: PlacementAppealPolicySource,
      useClass: UnconfiguredPlacementAppealPolicySource,
    },
    TvetPlacementCaseService,
    TvetLogbookSyncService,
    TvetSupervisorViewService,
    {
      provide: PlacementOfflineBoundsSource,
      useClass: UndecidedPlacementOfflineBoundsSource,
    },
    { provide: PlacementGrantSource, useClass: StoredPlacementGrantSource },
    TvetLogbookEvidenceService,
    TvetIndustryFacade,
    TvetIndustryService,
    TvetTradesService,
    TvetStatsService,
    TvetUnitInstructorService,
    TvetEquipmentService,
    TvetCompetencyUnitsService,
    TvetCompetencyAttemptsService,
    TvetCompetencyProgressService,
    TvetCompetencyAwardsService,
    TvetCompetencyOutcomesService,
    TvetCompetencyAccommodationsService,
    TvetAccommodationRequestsService,
    TvetAccommodationChoicesService,
    TvetAccommodationGrantGuard,
    TvetCompetencyProgrammeReferencesService,
    TvetGovernedProducersService,
    {
      provide: TVET_PRODUCER_APPROVERS,
      inject: [NamedApproverService],
      useFactory: tvetProducerApprovers,
    },
    ACTIVE_RELEASE_PROFILE_PROVIDER,
    FamilyRouteAdmissionMiddleware,
  ],
  exports: [TvetService],
})
export class TvetModule implements NestModule {
  /** Feature 61 FR-003 / US-61.1: BP-TERTIARY family admission, every route and method, fail-closed. */
  configure(consumer: MiddlewareConsumer): void {
    consumer
      .apply(FamilyRouteAdmissionMiddleware)
      .forRoutes(...TVET_CONTROLLERS);
  }
}
