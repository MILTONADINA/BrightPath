import { Module } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SchoolCalendarReader } from './school-calendar-read.helper';
import { TenantConfigController } from './tenant-config.controller';
import { TenantConfigVersionService } from './tenant-config-version.service';
import { TenantLifecycleService } from './tenant-lifecycle.service';
import { TenantPlatformLifecycleController } from './tenant-platform-lifecycle.controller';
import { TenantProvisioningService } from './tenant-provisioning.service';
import {
  PROVISIONING_SUBJECT_VERIFIER,
  UnboundProvisioningSubjectVerifier,
} from './tenant-provisioning-verifier';

/** BPA-DOMAIN-PERSISTENCE (feature 14): tenant provisioning, lifecycle and configuration versions. */
@Module({
  controllers: [TenantPlatformLifecycleController, TenantConfigController],
  providers: [
    PrismaService,
    TenantProvisioningService,
    TenantLifecycleService,
    TenantConfigVersionService,
    SchoolCalendarReader,
    {
      provide: PROVISIONING_SUBJECT_VERIFIER,
      useClass: UnboundProvisioningSubjectVerifier,
    },
  ],
})
export class DomainPersistenceModule {}
