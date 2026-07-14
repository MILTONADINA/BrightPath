import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { DataImportLogController } from './data-import-log.controller';
import { AdminCostMetricsController } from './admin-cost-metrics.controller';
import { AdminCostMetricsService } from './admin-cost-metrics.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [
    AdminController,
    DataImportLogController,
    AdminCostMetricsController,
  ],
  providers: [AdminCostMetricsService],
})
export class AdminModule {}
