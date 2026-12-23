import { Module } from '@nestjs/common';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import { BillingPeriodReadService } from './billing-period-read.service';
import { PlatformBillingPeriodsController } from './platform-billing-periods.controller';

/**
 * Billing periods (feature 93). Only the operator read is mounted (BPR-1). The
 * writing BillingPeriodService is not provided here: its count, price and
 * standing ports have no real source, so every write would refuse everyone.
 */
@Module({
  controllers: [PlatformBillingPeriodsController],
  providers: [BillingPeriodReadService, PlatformOperatorGrantGuard],
})
export class PlatformBillingModule {}
