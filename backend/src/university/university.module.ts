import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { FamilyRouteAdmissionMiddleware } from '../common/family-route-admission.middleware';
import { ACTIVE_RELEASE_PROFILE_PROVIDER } from '../common/active-release-profile';
import { UniversityCourseCatalogueReadController } from './university-course-catalogue-read.controller';
import { UniversityCourseCatalogueController } from './university-course-catalogue.controller';
import { UniversityCourseCatalogueGuard } from './university-course-catalogue.guard';
import { UniversityCourseCatalogueReadService } from './university-course-catalogue-read.service';
import { UniversityCourseWriterService } from './university-course-writer.service';
import { UniversityController } from './university.controller';
import { UniversityFacultyController } from './university-faculty.controller';
import { UniversityFacultyDirectoryController } from './university-faculty-directory.controller';
import { UniversityDepartmentsController } from './university-departments.controller';
import { UniversityDashboardController } from './university-dashboard.controller';
import { UniversityThesisListController } from './university-thesis-list.controller';
import { UniversityThesisPageService } from './university-thesis-page.service';
import { UniversityDVCPendingController } from './university-dvc-pending.controller';
import { UniversityChairController } from './university-chair.controller';
import { UniversityChairSectionsController } from './university-chair-sections.controller';
import { UniversityCoursesReadController } from './university-courses-read.controller';
import { UniversityWriteController } from './university-write.controller';
import { UniversityRegistrarController } from './university-registrar.controller';
import { UniversityExamInvigilatorsReadController } from './university-exam-invigilators-read.controller';
import { UniversityStructurePagesController } from './university-structure-pages.controller';
import { UniversityRegistrationCoverageController } from './university-registration-coverage.controller';
import { UniversityRegistrationCoverageService } from './university-registration-coverage.service';
import { TertiaryRegistrationController } from './tertiary-registration.controller';
import { TertiaryRegistrationTransitionController } from './tertiary-registration-transition.controller';
import { TertiaryRegistrationSeatController } from './tertiary-registration-seat.controller';
import { TertiaryRegistrationAccommodationController } from './tertiary-registration-accommodation.controller';
import { UniversityTertiaryRegistrationService } from './university-registration-commit.service';
import { TertiaryRegistrationEvaluateController } from './tertiary-registration-evaluate.controller';
import { UniversityRegistrationEvaluateService } from './university-registration-evaluate.service';
import { UniversityRegistrationTransitionService } from './university-registration-transition.service';
import { TertiaryAcademicPeriodController } from './tertiary-academic-period.controller';
import { UniversityAcademicPeriodService } from './university-academic-period.service';
import { TertiaryCourseDraftController } from './tertiary-course-draft.controller';
import { UniversityCourseDraftService } from './university-course-draft.service';
import { TertiaryProgrammeDraftController } from './tertiary-programme-draft.controller';
import { UniversityProgrammeDraftService } from './university-programme-draft.service';
import { TertiaryCataloguePublicationController } from './tertiary-catalogue-publication.controller';
import { UniversityCataloguePublicationService } from './university-catalogue-publication.service';
import { TertiaryOfferingPublicationController } from './tertiary-offering-publication.controller';
import { UniversityOfferingPublicationService } from './university-offering-publication.service';
import { TertiaryLecturerWorkloadController } from './tertiary-lecturer-workload.controller';
import { TertiarySectionAllocationController } from './tertiary-section-allocation.controller';
import { TertiaryOfferingBrowseController } from './tertiary-offering-browse.controller';
import { TertiaryRegistrationDraftController } from './tertiary-registration-draft.controller';
import { TertiaryPrerequisiteEvaluationController } from './tertiary-prerequisite-evaluation.controller';
import { UniversityTertiaryWaitlistController } from './tertiary-waitlist.controller';
import { TertiaryRegistrationSubmitController } from './tertiary-registration-submit.controller';
import { UniversityRegistrationSubmitService } from './university-registration-submit.service';
import { TertiaryRegistrationChoicesController } from './tertiary-registration-choices.controller';
import { TertiaryRegistrationChoicesService } from './tertiary-registration-choices.service';
import { TertiaryTranscriptController } from './tertiary-transcript.controller';
import { TertiaryTranscriptService } from './tertiary-transcript.service';
import { TertiaryRegistrationLearnerController } from './tertiary-registration-learner.controller';
import { UniversityRegistrationGrantGate } from './university-registration-grant.helper';
import { UniversityRegistrationAdmittedCommitService } from './university-registration-admitted-commit.service';
import { UniversityWaitlistJoinService } from './university-waitlist-join.service';
import { UniversityWaitlistOfferService } from './university-waitlist-offer.service';
import { TertiaryWaitlistResponseController } from './tertiary-waitlist-response.controller';
import { UniversityWaitlistResponseService } from './university-waitlist-response.service';
import {
  TertiaryRegistrationFeePolicy,
  UnboundTertiaryRegistrationFeePolicy,
} from './university-registration-fee-policy';
import {
  TertiaryWaitlistNotifier,
  UndeliveredTertiaryWaitlistNotifier,
} from './university-waitlist-notifier';
import { UniversityPrerequisiteEvaluationService } from './university-prerequisite-evaluation.service';
import { UniversityRegistrationDraftService } from './university-registration-draft.service';
import { UniversityRegistrationDraftDiscardService } from './university-registration-draft-discard.service';
import { UniversityRegistrationDraftReadService } from './university-registration-draft-read.service';
import { UniversityOfferingBrowseService } from './university-offering-browse.service';
import { UniversitySectionAllocationService } from './university-section-allocation.service';
import { UniversityLecturerAssignmentService } from './university-lecturer-assignment.service';
import { UniversityLecturerAssignmentEndService } from './university-lecturer-assignment-end.service';
import { UniversityLecturerWorkloadReadService } from './university-lecturer-workload-read.service';
import { TertiaryCapabilityGrants } from './university-capability-grants';
import { StoredTertiaryCapabilityGrants } from './university-stored-grants.helper';
import { UniversityAcademicPeriodReadService } from './university-academic-period-read.service';
import { UniversityExamInvigilatorsReadService } from './university-exam-invigilators-read.service';
import { UniversityService } from './university.service';
import { UniversityChairSectionsService } from './university-chair-sections.service';
import { UniversityCoursesReadService } from './university-courses-read.service';
import { UniversityWriteService } from './university-write.service';
import { UniversityResearchReviewService } from './university-research-review.service';
import { UniversityResearchReviewController } from './university-research-review.controller';
import { UniversityResearchReviewCorrectionService } from './university-research-review-correction.service';
import { UniversityResearchReviewCorrectionController } from './university-research-review-correction.controller';
import { UniversityResearchProgressService } from './university-research-progress.service';
import { UniversityResearchProgressController } from './university-research-progress.controller';
import { UniversityResearchProgressRuleService } from './university-research-progress-rule.service';
import { UniversityResearchDraftsService } from './university-research-drafts.service';
import { UniversityResearchDraftsController } from './university-research-drafts.controller';
import { UniversityResearchDraftAccessService } from './university-research-draft-access.service';
import { UniversityResearchGrantsService } from './university-research-grants.service';
import { UniversityResearchGrantsController } from './university-research-grants.controller';
import { UniversityResearchPublicationService } from './university-research-publication.service';
import { UniversityResearchPublicationController } from './university-research-publication.controller';
import { UniversityResearchReminderService } from './university-research-reminders.service';
import { UniversityResearchReminderController } from './university-research-reminders.controller';
import { UniversityResearchReminderRuleService } from './university-research-reminder-rule.service';
import { UniversityResearchAccessService } from './university-research-access.service';
import { UniversityResearchAccessController } from './university-research-access.controller';
import { UniversityResearchCalendarService } from './university-research-calendar.service';
import { ExaminationPoliciesService } from './examination-policies/examination-policies.service';
import { ExaminationPolicyReadsService } from './examination-policies/policy-reads.service';
import { ResearchGovernanceService } from './panels/research-governance.service';
import { ResearchGovernanceQueryService } from './panels/research-governance-query.service';
import { UniversityResearchPoliciesController } from './university-research-policies.controller';
import { UniversityResearchPolicyReadsController } from './university-research-policy-reads.controller';
import { UniversityResearchDecisionsController } from './university-research-decisions.controller';
import { UniversityResearchDecisionListsController } from './university-research-decision-lists.controller';
import { ResearchGovernanceListsService } from './panels/research-governance-lists.service';
import { UniversityResearchCalendarController } from './university-research-calendar.controller';
import { UniversityResearchTimePolicyService } from './university-research-time-policy.service';
import { UniversityResearchProposalVersionService } from './university-research-proposal-version.service';
import { UniversityResearchProposalVersionController } from './university-research-proposal-version.controller';
import { UniversityResearchEthicsService } from './university-research-ethics.service';
import { UniversityResearchEthicsController } from './university-research-ethics.controller';
import { UniversityResearchSupervisorService } from './university-research-supervisor.service';
import { UniversityResearchSupervisorController } from './university-research-supervisor.controller';
import { UniversityResearchSupervisionReadService } from './university-research-supervision-read.service';
import { UniversityResearchSupervisionReadController } from './university-research-supervision-read.controller';
import { UniversityResearchResultService } from './university-research-result.service';
import { UniversityResearchResultController } from './university-research-result.controller';
import { UniversityResearchExaminerService } from './university-research-examiner.service';
import { UniversityResearchExaminerController } from './university-research-examiner.controller';
import { UniversityResearchSubmissionService } from './university-research-submission.service';
import { UniversityResearchSubmissionController } from './university-research-submission.controller';
import { UniversityResearchOwnProjectsController } from './university-research-own-projects.controller';
import { UniversityResearchOwnProjectsService } from './university-research-own-projects.service';
import { UniversityResearchCorrectionService } from './university-research-correction.service';
import { UniversityResearchCorrectionController } from './university-research-correction.controller';
import { UniversityResearchDefenceService } from './university-research-defence.service';
import { UniversityResearchDecisionService } from './university-research-decision.service';
import { UniversityResearchDefenceController } from './university-research-defence.controller';
import { UniversityResearchCapabilityService } from './university-research-capability.service';
import { UniversityResearchAuthorityService } from './university-research-authority.service';
import { UniversityResearchAuthorityController } from './university-research-authority.controller';
import { UniversityResearchCapstoneService } from './university-research-capstone.service';
import { UniversityResearchCapstoneController } from './university-research-capstone.controller';
import { UniversityResearchReviewReceiptService } from './university-research-review-receipt.service';
import { UniversityResearchReviewReceiptController } from './university-research-review-receipt.controller';
import {
  RESEARCH_REMINDER_PROVIDER,
  SandboxResearchReminderProvider,
} from './research-reminder-provider';
import { UniversityFacultyService } from './university-faculty.service';
import { UniversityFacultyCreateService } from './university-faculty-create.service';
import { UniversityDepartmentsService } from './university-departments.service';
import { UniversityDepartmentsMutationsService } from './university-departments-mutations.service';
import { UniversityDashboardService } from './university-dashboard.service';
import { UniversityRegistrarDashboardService } from './university-registrar-dashboard.service';
import { UniversityStructurePagesService } from './university-structure-pages.service';
import { PrismaModule } from '../prisma/prisma.module';
import { RegistrationRulesModule } from './registration-rules/registration-rules.module';
import { RoleGrantsModule } from '../auth/role-grants/role-grants.module';

import { SupervisorProjectsController } from './university-research-supervisor-projects.controller';
import { SupervisorProjectsService } from './university-research-supervisor-projects.service';
import { UniversityResearchQualificationsController } from './university-research-qualifications.controller';
import { UniversityResearchQualificationsService } from './university-research-qualifications.service';
import { UniversityResearchConflictsController } from './university-research-conflicts.controller';
import { UniversityResearchConflictsService } from './university-research-conflicts.service';

const UNIVERSITY_CONTROLLERS = [
  UniversityController,
  UniversityFacultyController,
  UniversityFacultyDirectoryController,
  UniversityDepartmentsController,
  UniversityDashboardController,
  // Before the :kind queue, so that pending/thesis reaches its own route.
  UniversityThesisListController,
  UniversityDVCPendingController,
  UniversityChairController,
  UniversityChairSectionsController,
  UniversityCoursesReadController,
  UniversityWriteController,
  UniversityResearchReviewController,
  UniversityResearchReviewCorrectionController,
  UniversityResearchProgressController,
  UniversityResearchDraftsController,
  UniversityResearchGrantsController,
  UniversityResearchPublicationController,
  UniversityResearchReminderController,
  // Register supervisor-choices before the project :id route.
  SupervisorProjectsController,
  UniversityResearchQualificationsController,
  UniversityResearchAccessController,
  UniversityResearchCalendarController,
  UniversityResearchPoliciesController,
  UniversityResearchPolicyReadsController,
  UniversityResearchDecisionsController,
  UniversityResearchDecisionListsController,
  UniversityResearchProposalVersionController,
  UniversityResearchEthicsController,
  UniversityResearchSupervisorController,
  UniversityResearchSupervisionReadController,
  UniversityResearchConflictsController,
  UniversityResearchResultController,
  UniversityResearchExaminerController,
  UniversityResearchSubmissionController,
  UniversityResearchOwnProjectsController,
  UniversityResearchCorrectionController,
  UniversityResearchDefenceController,
  UniversityResearchReviewReceiptController,
  UniversityResearchAuthorityController,
  UniversityResearchCapstoneController,
  UniversityRegistrarController,
  UniversityExamInvigilatorsReadController,
  UniversityStructurePagesController,
  UniversityRegistrationCoverageController,
  TertiaryRegistrationController,
  TertiaryRegistrationTransitionController,
  TertiaryRegistrationSeatController,
  TertiaryRegistrationAccommodationController,
  TertiaryAcademicPeriodController,
  TertiaryRegistrationEvaluateController,
  TertiaryCourseDraftController,
  TertiaryProgrammeDraftController,
  TertiaryCataloguePublicationController,
  TertiaryOfferingPublicationController,
  TertiaryLecturerWorkloadController,
  TertiarySectionAllocationController,
  TertiaryOfferingBrowseController,
  TertiaryRegistrationDraftController,
  TertiaryPrerequisiteEvaluationController,
  UniversityTertiaryWaitlistController,
  TertiaryRegistrationSubmitController,
  TertiaryRegistrationLearnerController,
  TertiaryRegistrationChoicesController,
  TertiaryTranscriptController,
  TertiaryWaitlistResponseController,
  UniversityCourseCatalogueController,
  UniversityCourseCatalogueReadController,
];

@Module({
  imports: [PrismaModule, RoleGrantsModule, RegistrationRulesModule],
  controllers: [...UNIVERSITY_CONTROLLERS],
  providers: [
    UniversityService,
    UniversityCourseWriterService,
    UniversityCourseCatalogueReadService,
    UniversityCourseCatalogueGuard,
    UniversityChairSectionsService,
    UniversityCoursesReadService,
    UniversityWriteService,
    UniversityResearchReviewService,
    UniversityResearchReviewCorrectionService,
    UniversityResearchProgressService,
    UniversityResearchProgressRuleService,
    UniversityResearchDraftsService,
    UniversityResearchDraftAccessService,
    UniversityResearchGrantsService,
    UniversityResearchPublicationService,
    UniversityResearchReminderService,
    UniversityResearchReminderRuleService,
    UniversityResearchAccessService,
    UniversityResearchCalendarService,
    ExaminationPoliciesService,
    ExaminationPolicyReadsService,
    ResearchGovernanceService,
    ResearchGovernanceQueryService,
    ResearchGovernanceListsService,
    UniversityResearchTimePolicyService,
    UniversityResearchProposalVersionService,
    UniversityResearchEthicsService,
    UniversityResearchSupervisorService,
    UniversityResearchSupervisionReadService,
    SupervisorProjectsService,
    UniversityResearchQualificationsService,
    UniversityResearchConflictsService,
    UniversityResearchResultService,
    UniversityResearchExaminerService,
    UniversityResearchSubmissionService,
    UniversityResearchOwnProjectsService,
    UniversityResearchCorrectionService,
    UniversityResearchDefenceService,
    UniversityResearchDecisionService,
    UniversityResearchCapabilityService,
    UniversityResearchReviewReceiptService,
    UniversityResearchAuthorityService,
    UniversityResearchCapstoneService,
    {
      provide: RESEARCH_REMINDER_PROVIDER,
      useClass: SandboxResearchReminderProvider,
    },
    UniversityFacultyService,
    UniversityFacultyCreateService,
    UniversityDepartmentsService,
    UniversityDepartmentsMutationsService,
    UniversityDashboardService,
    UniversityThesisPageService,
    UniversityRegistrarDashboardService,
    UniversityExamInvigilatorsReadService,
    UniversityStructurePagesService,
    UniversityRegistrationCoverageService,
    UniversityTertiaryRegistrationService,
    UniversityRegistrationTransitionService,
    TertiaryRegistrationChoicesService,
    TertiaryTranscriptService,
    UniversityAcademicPeriodService,
    UniversityAcademicPeriodReadService,
    UniversityRegistrationEvaluateService,
    UniversityCourseDraftService,
    UniversityProgrammeDraftService,
    UniversityCataloguePublicationService,
    UniversityOfferingPublicationService,
    UniversityLecturerAssignmentService,
    UniversityLecturerAssignmentEndService,
    UniversityLecturerWorkloadReadService,
    UniversitySectionAllocationService,
    UniversityOfferingBrowseService,
    UniversityRegistrationDraftService,
    UniversityRegistrationDraftDiscardService,
    UniversityRegistrationDraftReadService,
    UniversityPrerequisiteEvaluationService,
    UniversityWaitlistJoinService,
    UniversityRegistrationSubmitService,
    UniversityRegistrationGrantGate,
    UniversityRegistrationAdmittedCommitService,
    UniversityWaitlistOfferService,
    UniversityWaitlistResponseService,
    {
      provide: TertiaryRegistrationFeePolicy,
      useClass: UnboundTertiaryRegistrationFeePolicy,
    },
    {
      provide: TertiaryWaitlistNotifier,
      useClass: UndeliveredTertiaryWaitlistNotifier,
    },
    {
      provide: TertiaryCapabilityGrants,
      useClass: StoredTertiaryCapabilityGrants,
    },
    ACTIVE_RELEASE_PROFILE_PROVIDER,
    FamilyRouteAdmissionMiddleware,
  ],
  exports: [UniversityService],
})
export class UniversityModule implements NestModule {
  /** Feature 61 FR-003 / US-61.1: BP-TERTIARY family admission, every route and method, fail-closed. */
  configure(consumer: MiddlewareConsumer): void {
    consumer
      .apply(FamilyRouteAdmissionMiddleware)
      .forRoutes(...UNIVERSITY_CONTROLLERS);
  }
}
