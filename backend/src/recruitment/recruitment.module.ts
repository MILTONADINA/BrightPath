import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { RecruitmentApplicationInboxController } from './recruitment-application-inbox.controller';
import { RecruitmentApplicationInboxService } from './recruitment-application-inbox.service';
import { RecruitmentApplicationReviewService } from './recruitment-application-review.service';
import { RecruitmentApplicationVersionsController } from './recruitment-application-versions.controller';
import { RecruitmentApplicationVersionsService } from './recruitment-application-versions.service';
import {
  RecruitmentFileContract,
  UnverifiedRecruitmentFileContract,
} from './recruitment-file-contract';
import { RecruitmentAppealsController } from './recruitment-appeals.controller';
import { RecruitmentAppealsService } from './recruitment-appeals.service';
import { RecruitmentChecksController } from './recruitment-checks.controller';
import { RecruitmentChecksService } from './recruitment-checks.service';
import { RecruitmentApplicationsController } from './recruitment-applications.controller';
import { RecruitmentApplicationsService } from './recruitment-applications.service';
import { RecruitmentDeliveriesController } from './recruitment-deliveries.controller';
import { RecruitmentDeliveriesService } from './recruitment-deliveries.service';
import { RecruitmentAccommodationsService } from './recruitment-accommodations.service';
import { RecruitmentAssessmentsController } from './recruitment-assessments.controller';
import { RecruitmentAssessmentsService } from './recruitment-assessments.service';
import { RecruitmentDecisionsController } from './recruitment-decisions.controller';
import { RecruitmentDecisionsService } from './recruitment-decisions.service';
import { RecruitmentConversionController } from './recruitment-conversion.controller';
import { RecruitmentConversionService } from './recruitment-conversion.service';
import { RecruitmentOfferReadsController } from './recruitment-offer-reads.controller';
import { RecruitmentOfferReadsService } from './recruitment-offer-reads.service';
import { RecruitmentOffersController } from './recruitment-offers.controller';
import { RecruitmentOffersService } from './recruitment-offers.service';
import {
  RecruitmentCapabilityGuard,
  RecruitmentGrantSource,
} from './recruitment-capability.guard';
import { StoredRecruitmentGrantSource } from './recruitment-stored-grant.source';
import { RecruitmentPoliciesController } from './recruitment-policies.controller';
import { RecruitmentPoliciesService } from './recruitment-policies.service';
import { RecruitmentPublicController } from './recruitment-public.controller';
import { RecruitmentPublicIntakeDisabledGuard } from './recruitment-public-intake-disabled.guard';
import { RecruitmentReadCapabilityGuard } from './recruitment-read-capability.guard';
import { RecruitmentRequisitionReadsController } from './recruitment-requisition-reads.controller';
import { RecruitmentRequisitionReadsService } from './recruitment-requisition-reads.service';
import { RecruitmentRequisitionReviewController } from './recruitment-requisition-review.controller';
import { RecruitmentRequisitionReviewService } from './recruitment-requisition-review.service';
import { RecruitmentRequisitionsController } from './recruitment-requisitions.controller';
import { RecruitmentRequisitionsService } from './recruitment-requisitions.service';
import { RecruitmentStaffCandidatesController } from './recruitment-staff-candidates.controller';
import { RecruitmentStaffCandidatesService } from './recruitment-staff-candidates.service';

/** BPA-RECRUITMENT (feature 32): requisitions, applications, decisions and offers over the recruitment tables. */
import { RecruitmentEvidenceReadsController } from './recruitment-evidence-reads.controller';
import { RecruitmentEvidenceReadsService } from './recruitment-evidence-reads.service';

@Module({
  imports: [PrismaModule],
  controllers: [
    RecruitmentPoliciesController,
    RecruitmentRequisitionsController,
    RecruitmentRequisitionReviewController,
    RecruitmentRequisitionReadsController,
    RecruitmentApplicationsController,
    RecruitmentApplicationInboxController,
    RecruitmentApplicationVersionsController,
    RecruitmentChecksController,
    RecruitmentAppealsController,
    RecruitmentDecisionsController,
    RecruitmentEvidenceReadsController,
    RecruitmentAssessmentsController,
    RecruitmentOffersController,
    RecruitmentOfferReadsController,
    RecruitmentDeliveriesController,
    RecruitmentConversionController,
    RecruitmentPublicController,
    RecruitmentStaffCandidatesController,
  ],
  providers: [
    {
      provide: RecruitmentGrantSource,
      useClass: StoredRecruitmentGrantSource,
    },
    RecruitmentCapabilityGuard,
    RecruitmentReadCapabilityGuard,
    RecruitmentPublicIntakeDisabledGuard,
    RecruitmentPoliciesService,
    RecruitmentRequisitionReviewService,
    RecruitmentRequisitionsService,
    RecruitmentRequisitionReadsService,
    {
      provide: RecruitmentFileContract,
      useClass: UnverifiedRecruitmentFileContract,
    },
    RecruitmentApplicationsService,
    RecruitmentApplicationVersionsService,
    RecruitmentApplicationReviewService,
    RecruitmentApplicationInboxService,
    RecruitmentChecksService,
    RecruitmentAppealsService,
    RecruitmentDecisionsService,
    RecruitmentEvidenceReadsService,
    RecruitmentAssessmentsService,
    RecruitmentAccommodationsService,
    RecruitmentOffersService,
    RecruitmentOfferReadsService,
    RecruitmentDeliveriesService,
    RecruitmentConversionService,
    RecruitmentStaffCandidatesService,
  ],
})
export class RecruitmentModule {}
