import { Module } from '@nestjs/common';
import { DashboardController } from './dashboard.controller';
import { StatsService } from './stats.service';

@Module({
  controllers: [DashboardController],
  providers: [StatsService],
})
export class AnalyticsModule {}
