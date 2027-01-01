import { Module } from '@nestjs/common';
import { RoleGrantsModule } from '../auth/role-grants/role-grants.module';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import { BillingPeriodChoicesService } from './billing-period-choices.service';
import { BillingPeriodReadService } from './billing-period-read.service';
import { PlatformBillingChoicesController } from './platform-billing-choices.controller';
import { PlatformBillingPeriodsController } from './platform-billing-periods.controller';

/**
 * Billing periods (feature 93). Only the operator reads are mounted (BPR-1,
 * BPR-6). The
 * writing BillingPeriodService is not provided here: nothing real backs its
 * payment evidence or standing ports, and no binding supplies the scope facts
 * SchoolCountryBillingScope needs, so it could only be mounted on a stand-in.
 */
@Module({
  imports: [RoleGrantsModule],
  controllers: [
    PlatformBillingPeriodsController,
    PlatformBillingChoicesController,
  ],
  providers: [
    BillingPeriodReadService,
    BillingPeriodChoicesService,
    PlatformOperatorGrantGuard,
  ],
})
export class PlatformBillingModule {}
