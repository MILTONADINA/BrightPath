import { Module } from '@nestjs/common';
import { OwnerController } from './owner.controller';
import { OwnerAnalyticsController } from './owner-analytics.controller';
import { OwnerSchoolsController } from './owner-schools.controller';
import { OwnerBillingController } from './owner-billing.controller';
import { OwnerUsageController } from './owner-usage.controller';
import { OwnerService } from './owner.service';
import { OwnerSchoolsService } from './owner-schools.service';
import { OwnerBillingService } from './owner-billing.service';
import { OwnerUsageService } from './owner-usage.service';
import { OwnerNetworkService } from './owner-network.service';
import { OwnerAnalyticsService } from './owner-analytics.service';
import { OwnerDashboardService } from './owner-dashboard.service';
import { OwnerAggregatedReportService } from './owner-aggregated-report.service';
import { OwnerContextService } from './owner-context.service';
import { OwnerOrganizationService } from './owner-organization.service';
import { PrismaModule } from '../prisma/prisma.module';
import { OnboardingModule } from '../onboarding/onboarding.module';

@Module({
  imports: [PrismaModule, OnboardingModule],
  controllers: [
    OwnerController,
    OwnerAnalyticsController,
    OwnerSchoolsController,
    OwnerBillingController,
    OwnerUsageController,
  ],
  providers: [
    OwnerService,
    OwnerSchoolsService,
    OwnerBillingService,
    OwnerUsageService,
    OwnerNetworkService,
    OwnerAnalyticsService,
    OwnerDashboardService,
    OwnerAggregatedReportService,
    OwnerContextService,
    OwnerOrganizationService,
  ],
  exports: [OwnerService],
})
export class OwnerModule {}
