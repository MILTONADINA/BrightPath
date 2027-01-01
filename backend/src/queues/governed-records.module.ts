import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { OPERATOR_ROSTER_SOURCE } from '../auth/role-grants/authority-source.ports';
import { InstalledOperatorRosterSource } from '../auth/role-grants/operator-roster.source';
import { PrismaOperatorRosterMark } from '../auth/role-grants/operator-roster-mark.store';
import { EvidenceHoldsController } from '../files/usage/governed-evidence-holds.controller';
import { JobRetentionController } from './governed-job-retention.controller';
import { WebhookRetentionController } from './governed-webhook-retention.controller';
import { GovernedStandingGuard } from './governed-standing.guard';
import { GovernedRecordsService } from './governed-records.service';
@Module({
  imports: [PrismaModule],
  controllers: [
    EvidenceHoldsController,
    JobRetentionController,
    WebhookRetentionController,
  ],
  providers: [
    GovernedRecordsService,
    GovernedStandingGuard,
    PrismaOperatorRosterMark,
    {
      provide: OPERATOR_ROSTER_SOURCE,
      useClass: InstalledOperatorRosterSource,
    },
  ],
})
export class GovernedRecordsModule {}
