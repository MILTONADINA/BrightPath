import { Module } from '@nestjs/common';
import { KcseAnalyticsController } from './kcse-analytics.controller';
import { KcseAnalyticsService } from './kcse-analytics.service';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { GovernedKcseAnalyticsService } from './governed-kcse-analytics.service';
import {
  GOVERNED_KCSE_ROWS,
  governedKcseRows,
} from './governed-kcse-rows.helper';

/**
 * KcseAnalyticsModule — GET /analytics/kcse/:year aggregation. Kept as its own
 * module so the (already large) AnalyticsModule stays untouched.
 */
@Module({
  imports: [PrismaModule],
  controllers: [KcseAnalyticsController],
  providers: [
    // Feature 55 GR-09: published exam results are read beside the legacy rows.
    { provide: KcseAnalyticsService, useClass: GovernedKcseAnalyticsService },
    {
      provide: GOVERNED_KCSE_ROWS,
      useFactory: governedKcseRows,
      inject: [PrismaService],
    },
  ],
})
export class KcseAnalyticsModule {}
