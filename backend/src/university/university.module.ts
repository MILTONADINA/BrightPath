import { Module } from '@nestjs/common';
import { UniversityController } from './university.controller';
import { UniversityFacultyController } from './university-faculty.controller';
import { UniversityFacultyDirectoryController } from './university-faculty-directory.controller';
import { UniversityDepartmentsController } from './university-departments.controller';
import { UniversityDashboardController } from './university-dashboard.controller';
import { UniversityDVCPendingController } from './university-dvc-pending.controller';
import { UniversityChairController } from './university-chair.controller';
import { UniversityChairSectionsController } from './university-chair-sections.controller';
import { UniversityCoursesReadController } from './university-courses-read.controller';
import { UniversityWriteController } from './university-write.controller';
import { UniversityRegistrarController } from './university-registrar.controller';
import { UniversityExamInvigilatorsReadController } from './university-exam-invigilators-read.controller';
import { UniversityStructurePagesController } from './university-structure-pages.controller';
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

@Module({
  imports: [PrismaModule],
  controllers: [
    UniversityController,
    UniversityFacultyController,
    UniversityFacultyDirectoryController,
    UniversityDepartmentsController,
    UniversityDashboardController,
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
    UniversityResearchAccessController,
    UniversityResearchCalendarController,
    UniversityResearchProposalVersionController,
    UniversityResearchEthicsController,
    UniversityResearchSupervisorController,
    UniversityResearchSupervisionReadController,
    UniversityResearchResultController,
    UniversityResearchExaminerController,
    UniversityResearchSubmissionController,
    UniversityResearchCorrectionController,
    UniversityResearchDefenceController,
    UniversityResearchReviewReceiptController,
    UniversityResearchAuthorityController,
    UniversityResearchCapstoneController,
    UniversityRegistrarController,
    UniversityExamInvigilatorsReadController,
    UniversityStructurePagesController,
  ],
  providers: [
    UniversityService,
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
    UniversityResearchTimePolicyService,
    UniversityResearchProposalVersionService,
    UniversityResearchEthicsService,
    UniversityResearchSupervisorService,
    UniversityResearchSupervisionReadService,
    UniversityResearchResultService,
    UniversityResearchExaminerService,
    UniversityResearchSubmissionService,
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
    UniversityRegistrarDashboardService,
    UniversityExamInvigilatorsReadService,
    UniversityStructurePagesService,
  ],
  exports: [UniversityService],
})
export class UniversityModule {}
