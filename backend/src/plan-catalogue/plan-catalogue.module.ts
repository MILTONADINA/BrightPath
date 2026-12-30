import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import { PlanCatalogueStateController } from './plan-catalogue-state.controller';
import { PlanCatalogueController } from './plan-catalogue.controller';
import { PlanCatalogueService } from './plan-catalogue.service';
import { PlanInstanceReadController } from './plan-instance-read.controller';
import { PlanInstanceReadService } from './plan-instance-read.service';
import { PlanInstanceController } from './plan-instance.controller';
import { PlanInstanceService } from './plan-instance.service';

/**
 * Feature 93 PLC-1 to PLC-5 (J108, J111 to J114). No school-side writer is
 * admitted. No manifest admits the routes' release catalogue rows, so a
 * release-restricted runtime refuses them.
 */
@Module({
  imports: [AuditModule],
  controllers: [
    PlanCatalogueController,
    PlanCatalogueStateController,
    PlanInstanceController,
    PlanInstanceReadController,
  ],
  providers: [
    PlanCatalogueService,
    PlanInstanceService,
    PlanInstanceReadService,
    PlatformOperatorGrantGuard,
  ],
})
export class PlanCatalogueModule {}
