import { AdminModule } from './admin.module';
import { AdminController } from './admin.controller';
import { DataImportLogController } from './data-import-log.controller';
import { AdminCostMetricsController } from './admin-cost-metrics.controller';
import { AdminCostMetricsService } from './admin-cost-metrics.service';
import { PrismaModule } from '../prisma/prisma.module';

describe('AdminModule', () => {
  // G6.4: the module's wiring, not its existence. Under the jest runtime the
  // cleanup flag is unset, so INV-SEC-103's purge controller must be absent
  // (flag variants: admin-test-data-registration.spec.ts).
  it('mounts exactly the admin, import-log and cost-metrics controllers', () => {
    expect(process.env.ADMIN_TEST_DATA_CLEANUP_ENABLED).toBeUndefined();
    expect(Reflect.getMetadata('controllers', AdminModule)).toEqual([
      AdminController,
      DataImportLogController,
      AdminCostMetricsController,
    ]);
  });

  it('provides the cost-metrics service over the Prisma module', () => {
    expect(Reflect.getMetadata('providers', AdminModule)).toEqual([
      AdminCostMetricsService,
    ]);
    expect(Reflect.getMetadata('imports', AdminModule)).toEqual([PrismaModule]);
  });
});
