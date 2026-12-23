import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { GovernedRecords } from '../release-control/governed/governed-records.service';
import { SchoolRecordAuthorityModule } from '../release-control/governed/school-named-record-authority';
import { KcseResultsController } from './governed-kcse-results.controller';
import { KcseResultsService } from './governed-kcse-results.service';

/**
 * Feature 55 GR-09. The school-named approver publishes; entering results stays
 * refused until a drafting capability exists (school-named-record-authority).
 */
@Module({
  imports: [PrismaModule, SchoolRecordAuthorityModule],
  controllers: [KcseResultsController],
  providers: [GovernedRecords, KcseResultsService],
})
export class KcseResultsModule {}
