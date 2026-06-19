import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AuthCalendarBillingService } from './auth-calendar-billing.service';
import { CalendarSettingsWriteService } from './calendar-settings.service';
import { DataHealthService } from './data-health.service';
import { AuthContextController } from './auth-context.controller';
import { CalendarSettingsController } from './calendar-settings.controller';
import { BillingPlansController } from './billing-plans.controller';
import { DataHealthController } from './data-health.controller';

/**
 * Auth / Calendar / Billing cluster — fills in portal-required read endpoints
 * that previously 404'd: auth context, calendar settings, the active plan
 * instance and the admin data-health report.
 */
@Module({
  imports: [PrismaModule],
  providers: [
    AuthCalendarBillingService,
    CalendarSettingsWriteService,
    DataHealthService,
  ],
  controllers: [
    AuthContextController,
    CalendarSettingsController,
    BillingPlansController,
    DataHealthController,
  ],
  exports: [AuthCalendarBillingService],
})
export class AuthCalendarBillingModule {}
