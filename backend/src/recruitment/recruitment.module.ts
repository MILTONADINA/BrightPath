import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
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
import { RecruitmentOffersController } from './recruitment-offers.controller';
import { RecruitmentOffersService } from './recruitment-offers.service';
import { RecruitmentRequisitionsController } from './recruitment-requisitions.controller';
import { RecruitmentRequisitionsService } from './recruitment-requisitions.service';

/** BPA-RECRUITMENT (feature 32): requisitions, applications, decisions and offers over the recruitment tables. */
@Module({
  imports: [PrismaModule],
  controllers: [
    RecruitmentRequisitionsController,
    RecruitmentApplicationsController,
    RecruitmentDecisionsController,
    RecruitmentAssessmentsController,
    RecruitmentOffersController,
    RecruitmentDeliveriesController,
    RecruitmentConversionController,
  ],
  providers: [
    RecruitmentRequisitionsService,
    RecruitmentApplicationsService,
    RecruitmentDecisionsService,
    RecruitmentAssessmentsService,
    RecruitmentAccommodationsService,
    RecruitmentOffersService,
    RecruitmentDeliveriesService,
    RecruitmentConversionService,
  ],
})
export class RecruitmentModule {}
