import { Module } from '@nestjs/common';
import { AnalyticsController } from './analytics.controller';
import { StatsService } from './stats.service';
import { AdvancedAnalyticsController } from './advanced-analytics.controller';
import { AdvancedAnalyticsService } from './advanced-analytics.service';
import { InsightsService } from './insights.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [AnalyticsController, AdvancedAnalyticsController],
  providers: [StatsService, AdvancedAnalyticsService, InsightsService],
})
export class AnalyticsModule {}
