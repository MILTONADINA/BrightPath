import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { GovernedRecords } from '../release-control/governed/governed-records.service';
import { SchoolRecordAuthorityModule } from '../release-control/governed/school-named-record-authority';
import { KcseDraftOptionsService } from './governed-kcse-draft-options.service';
import { KcseResultsController } from './governed-kcse-results.controller';
import { KcseResultsService } from './governed-kcse-results.service';

/**
 * Feature 55 GR-09. A holder of the drafting capability enters a result; a
 * different, school-named approver publishes it.
 */
@Module({
  imports: [PrismaModule, SchoolRecordAuthorityModule],
  controllers: [KcseResultsController],
  providers: [GovernedRecords, KcseResultsService, KcseDraftOptionsService],
})
export class KcseResultsModule {}
