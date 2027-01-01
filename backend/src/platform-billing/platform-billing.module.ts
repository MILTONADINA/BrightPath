import { Module } from '@nestjs/common';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import { BillingPeriodReadService } from './billing-period-read.service';
import { PlatformBillingPeriodsController } from './platform-billing-periods.controller';

/**
 * Billing periods (feature 93). Only the operator read is mounted (BPR-1). The
 * writing BillingPeriodService is not provided here: nothing real backs its
 * payment evidence or standing ports, and no binding supplies the scope facts
 * SchoolCountryBillingScope needs, so it could only be mounted on a stand-in.
 */
@Module({
  controllers: [PlatformBillingPeriodsController],
  providers: [BillingPeriodReadService, PlatformOperatorGrantGuard],
})
export class PlatformBillingModule {}
