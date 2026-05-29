import { Module } from '@nestjs/common';
import { PlatformController } from './platform.controller';
import { PlatformTenantsController } from './platform-tenants.controller';
import { PlatformAdminController } from './platform-admin.controller';
import { PlatformSystemController } from './platform-system.controller';
import { PlatformService } from './platform.service';
import { PlatformStatsService } from './platform-stats.service';
import { PlatformTenantsService } from './platform-tenants.service';
import { PlatformBillingService } from './platform-billing.service';
import { PlatformSystemService } from './platform-system.service';
import { PlatformAuditJobsService } from './platform-audit-jobs.service';
import { PlatformPoliciesService } from './platform-policies.service';
import { PlatformSettingsService } from './platform-settings.service';
import { PlatformTransfersService } from './platform-transfers.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [
    PlatformController,
    PlatformTenantsController,
    PlatformAdminController,
    PlatformSystemController,
  ],
  providers: [
    PlatformService,
    PlatformStatsService,
    PlatformTenantsService,
    PlatformBillingService,
    PlatformSystemService,
    PlatformAuditJobsService,
    PlatformPoliciesService,
    PlatformSettingsService,
    PlatformTransfersService,
  ],
  exports: [PlatformService],
})
export class PlatformModule {}
