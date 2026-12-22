import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { GovernedRecords } from '../release-control/governed/governed-records.service';
import { WebhookRetentionPoliciesController } from './governed-webhook-retention.controller';
import { WebhookRetentionPoliciesService } from './governed-webhook-retention.service';

/** Feature 55 GR-06. PLATFORM_OPERATOR_AUTHORITY is deliberately unbound. */
@Module({
  imports: [PrismaModule],
  controllers: [WebhookRetentionPoliciesController],
  providers: [GovernedRecords, WebhookRetentionPoliciesService],
})
export class WebhookRetentionPoliciesModule {}
