import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { RecruitmentRequisitionsController } from './recruitment-requisitions.controller';
import { RecruitmentRequisitionsService } from './recruitment-requisitions.service';

/** BPA-RECRUITMENT (feature 32): requisitions, decisions and offers over the recruitment tables. */
@Module({
  imports: [PrismaModule],
  controllers: [RecruitmentRequisitionsController],
  providers: [RecruitmentRequisitionsService],
})
export class RecruitmentModule {}
