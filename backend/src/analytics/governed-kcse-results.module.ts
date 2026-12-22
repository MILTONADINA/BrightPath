import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { GovernedRecords } from '../release-control/governed/governed-records.service';
import { KcseResultsController } from './governed-kcse-results.controller';
import { KcseResultsService } from './governed-kcse-results.service';

/**
 * Feature 55 GR-09. SCHOOL_RECORD_AUTHORITY is deliberately unbound: the
 * service then refuses everyone.
 */
@Module({
  imports: [PrismaModule],
  controllers: [KcseResultsController],
  providers: [GovernedRecords, KcseResultsService],
})
export class KcseResultsModule {}
