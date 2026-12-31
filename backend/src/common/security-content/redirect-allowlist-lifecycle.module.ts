import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { RoleGrantsModule } from '../../auth/role-grants/role-grants.module';
import { SECURITY_CONFIGURATION_GUARD_PROVIDERS } from '../../platform/security-configuration-duty.guard';
import { RedirectAllowlistLifecycleController } from './redirect-allowlist-lifecycle.controller';
import { RedirectAllowlistLifecycleService } from './redirect-allowlist-lifecycle.service';

/** Feature 33 FR-032. The operator port asks the exact roster duty (INV-AUTHZ-596). */
@Module({
  imports: [PrismaModule, RoleGrantsModule],
  controllers: [RedirectAllowlistLifecycleController],
  providers: [
    ...SECURITY_CONFIGURATION_GUARD_PROVIDERS,
    RedirectAllowlistLifecycleService,
  ],
})
export class RedirectAllowlistLifecycleModule {}
