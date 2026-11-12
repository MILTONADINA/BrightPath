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
import { UniversityRegistrationCoverageController } from './university-registration-coverage.controller';
import { UniversityRegistrationCoverageService } from './university-registration-coverage.service';
import { TertiaryRegistrationController } from './tertiary-registration.controller';
import { TertiaryRegistrationTransitionController } from './tertiary-registration-transition.controller';
import { TertiaryRegistrationSeatController } from './tertiary-registration-seat.controller';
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
import { TertiaryWaitlistController } from './tertiary-waitlist.controller';
import { TertiaryRegistrationSubmitController } from './tertiary-registration-submit.controller';
import { UniversityRegistrationSubmitService } from './university-registration-submit.service';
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
import {
  DenyAllTertiaryCapabilityGrants,
  TertiaryCapabilityGrants,
} from './university-capability-grants';
import { UniversityAcademicPeriodReadService } from './university-academic-period-read.service';
import { UniversityExamInvigilatorsReadService } from './university-exam-invigilators-read.service';
import { UniversityService } from './university.service';
import { UniversityChairSectionsService } from './university-chair-sections.service';
import { UniversityCoursesReadService } from './university-courses-read.service';
import { UniversityWriteService } from './university-write.service';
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
    UniversityRegistrarController,
    UniversityExamInvigilatorsReadController,
    UniversityStructurePagesController,
    UniversityRegistrationCoverageController,
    TertiaryRegistrationController,
    TertiaryRegistrationTransitionController,
    TertiaryRegistrationSeatController,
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
    TertiaryWaitlistController,
    TertiaryRegistrationSubmitController,
    TertiaryWaitlistResponseController,
  ],
  providers: [
    UniversityService,
    UniversityChairSectionsService,
    UniversityCoursesReadService,
    UniversityWriteService,
    UniversityFacultyService,
    UniversityFacultyCreateService,
    UniversityDepartmentsService,
    UniversityDepartmentsMutationsService,
    UniversityDashboardService,
    UniversityRegistrarDashboardService,
    UniversityExamInvigilatorsReadService,
    UniversityStructurePagesService,
    UniversityRegistrationCoverageService,
    UniversityTertiaryRegistrationService,
    UniversityRegistrationTransitionService,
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
      useClass: DenyAllTertiaryCapabilityGrants,
    },
  ],
  exports: [UniversityService],
})
export class UniversityModule {}
