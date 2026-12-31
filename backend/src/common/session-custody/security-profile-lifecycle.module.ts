import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { RoleGrantsModule } from '../../auth/role-grants/role-grants.module';
import { SECURITY_CONFIGURATION_GUARD_PROVIDERS } from '../../platform/security-configuration-duty.guard';
import { SecurityProfileLifecycleController } from './security-profile-lifecycle.controller';
import { SecurityProfileLifecycleService } from './security-profile-lifecycle.service';
import { SecurityProfileVersionService } from './security-profile-version.service';

/** Feature 33 FR-031. The operator port asks the exact roster duty (INV-AUTHZ-596). */
@Module({
  imports: [PrismaModule, RoleGrantsModule],
  controllers: [SecurityProfileLifecycleController],
  providers: [
    ...SECURITY_CONFIGURATION_GUARD_PROVIDERS,
    SecurityProfileVersionService,
    SecurityProfileLifecycleService,
  ],
})
export class SecurityProfileLifecycleModule {}
