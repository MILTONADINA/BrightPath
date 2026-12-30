import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { GovernedRecords } from '../../release-control/governed/governed-records.service';
import { SchoolRecordAuthorityModule } from '../../release-control/governed/school-named-record-authority';
import { EvidenceHoldsController } from './governed-evidence-holds.controller';
import { EvidenceHoldsService } from './governed-evidence-holds.service';

/**
 * Feature 55 GR-07. The school-named approver publishes; drafting stays refused
 * until a drafting capability exists (school-named-record-authority).
 */
@Module({
  imports: [PrismaModule, SchoolRecordAuthorityModule],
  controllers: [EvidenceHoldsController],
  providers: [GovernedRecords, EvidenceHoldsService],
})
export class EvidenceHoldsModule {}
