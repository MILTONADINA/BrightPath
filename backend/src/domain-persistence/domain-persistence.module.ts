import { Module } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SchoolCalendarReader } from './school-calendar-read.helper';
import { TenantConfigController } from './tenant-config.controller';
import { TenantConfigVersionService } from './tenant-config-version.service';
import { TenantLifecycleService } from './tenant-lifecycle.service';
import { TenantPlatformLifecycleController } from './tenant-platform-lifecycle.controller';
import { TenantProvisioningService } from './tenant-provisioning.service';
import { EmailModule } from '../communication/email/email.module';
import { INVITATION_POLICY_PORTS_PROVIDER } from '../identity/invitation-policy-ports.provider';
import { AuthModule } from '../auth/auth.module';
import { TenantProvisioningStepUpGuard } from './tenant-provisioning-step-up.guard';

/** BPA-DOMAIN-PERSISTENCE (feature 14): tenant provisioning, lifecycle and configuration versions. */
@Module({
  // BP-TENANT-PROVISION-001: the bootstrap-owner invitation uses the one
  // shared invitation ports binding and its single delivery path.
  imports: [EmailModule, AuthModule],
  controllers: [TenantPlatformLifecycleController, TenantConfigController],
  providers: [
    PrismaService,
    TenantProvisioningService,
    TenantProvisioningStepUpGuard,
    TenantLifecycleService,
    TenantConfigVersionService,
    SchoolCalendarReader,
    INVITATION_POLICY_PORTS_PROVIDER,
  ],
})
export class DomainPersistenceModule {}
