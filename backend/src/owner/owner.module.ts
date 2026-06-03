import { Module } from '@nestjs/common';
import { OwnerController } from './owner.controller';
import { OwnerAnalyticsController } from './owner-analytics.controller';
import { OwnerSchoolsController } from './owner-schools.controller';
import { OwnerService } from './owner.service';
import { OwnerSchoolsService } from './owner-schools.service';
import { OwnerNetworkService } from './owner-network.service';
import { OwnerAnalyticsService } from './owner-analytics.service';
import { OwnerDashboardService } from './owner-dashboard.service';
import { OwnerAggregatedReportService } from './owner-aggregated-report.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [
    OwnerController,
    OwnerAnalyticsController,
    OwnerSchoolsController,
  ],
  providers: [
    OwnerService,
    OwnerSchoolsService,
    OwnerNetworkService,
    OwnerAnalyticsService,
    OwnerDashboardService,
    OwnerAggregatedReportService,
  ],
  exports: [OwnerService],
})
export class OwnerModule {}
