import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { DataImportLogController } from './data-import-log.controller';
import { AdminCostMetricsController } from './admin-cost-metrics.controller';
import { AdminCostMetricsService } from './admin-cost-metrics.service';
import { AdminTestDataController } from './admin-test-data.controller';
import { adminTestDataRouteRegistered } from './admin-test-data-config.helper';
import { PrismaModule } from '../prisma/prisma.module';

// INV-SEC-103: the test-data purge route exists only with an explicit
// ADMIN_TEST_DATA_CLEANUP_ENABLED=true in a non-release-restricted development/
// test runtime, decided here at module construction; otherwise it is a 404.
const adminTestDataRoutes = adminTestDataRouteRegistered(process.env)
  ? [AdminTestDataController]
  : [];

@Module({
  imports: [PrismaModule],
  controllers: [
    AdminController,
    DataImportLogController,
    AdminCostMetricsController,
    ...adminTestDataRoutes,
  ],
  providers: [AdminCostMetricsService],
})
export class AdminModule {}
