import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { RecruitmentConversionController } from './recruitment-conversion.controller';
import { RecruitmentConversionService } from './recruitment-conversion.service';
import { RecruitmentOffersController } from './recruitment-offers.controller';
import { RecruitmentOffersService } from './recruitment-offers.service';
import { RecruitmentRequisitionsController } from './recruitment-requisitions.controller';
import { RecruitmentRequisitionsService } from './recruitment-requisitions.service';

/** BPA-RECRUITMENT (feature 32): requisitions, decisions and offers over the recruitment tables. */
@Module({
  imports: [PrismaModule],
  controllers: [
    RecruitmentRequisitionsController,
    RecruitmentOffersController,
    RecruitmentConversionController,
  ],
  providers: [
    RecruitmentRequisitionsService,
    RecruitmentOffersService,
    RecruitmentConversionService,
  ],
})
export class RecruitmentModule {}
