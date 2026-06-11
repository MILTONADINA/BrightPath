import { Module } from '@nestjs/common';
import { KcseAnalyticsController } from './kcse-analytics.controller';
import { KcseAnalyticsService } from './kcse-analytics.service';
import { PrismaModule } from '../prisma/prisma.module';

/**
 * KcseAnalyticsModule — GET /analytics/kcse/:year aggregation. Kept as its own
 * module so the (already large) AnalyticsModule stays untouched.
 */
@Module({
  imports: [PrismaModule],
  controllers: [KcseAnalyticsController],
  providers: [KcseAnalyticsService],
})
export class KcseAnalyticsModule {}
