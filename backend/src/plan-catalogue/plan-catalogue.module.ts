import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import { PlanCatalogueStateController } from './plan-catalogue-state.controller';
import { PlanCatalogueController } from './plan-catalogue.controller';
import { PlanCatalogueService } from './plan-catalogue.service';
import { PlanInstanceController } from './plan-instance.controller';
import { PlanInstanceService } from './plan-instance.service';

/**
 * Feature 93 PLC-1 to PLC-5 (J108, J111 to J114). No school-side writer is
 * admitted. The routes have no release catalogue entry, so a release-restricted
 * runtime refuses them.
 */
@Module({
  imports: [AuditModule],
  controllers: [
    PlanCatalogueController,
    PlanCatalogueStateController,
    PlanInstanceController,
  ],
  providers: [
    PlanCatalogueService,
    PlanInstanceService,
    PlatformOperatorGrantGuard,
  ],
})
export class PlanCatalogueModule {}
