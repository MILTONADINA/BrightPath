import { Module } from '@nestjs/common';
import { SecurityController } from './security.controller';
import { SecurityEventsController } from './security-events.controller';
import { SecurityMfaController } from './security-mfa.controller';
import { SecurityDevicesController } from './security-devices.controller';
import { SecurityMfaMethodsController } from './security-mfa-methods.controller';
import { SecurityOnpremController } from './security-onprem.controller';
import { SecurityWriteController } from './security-write.controller';
import { SecurityPreferencesController } from './security-preferences.controller';
import { Security2faController } from './security-2fa.controller';
import { SecurityService } from './security.service';
import { SecurityWriteService } from './security-write.service';
import { SecuritySessionsService } from './security-sessions.service';
import { SecurityMfaService } from './security-mfa.service';
import { SecurityMfaBackupCodesService } from './security-mfa-backup-codes.service';
import { SecurityLockoutService } from './security-lockout.service';
import { SecurityOnpremService } from './security-onprem.service';
import { SecurityApiKeysService } from './security-apikeys.service';
import { SecuritySettingsService } from './security-settings.service';
import { SecurityPreferencesService } from './security-preferences.service';
import { SameTenantUserGuard } from './same-tenant-user.guard';
import { PrismaService } from '../prisma/prisma.service';

@Module({
  controllers: [
    SecurityController,
    SecurityEventsController,
    SecurityMfaController,
    SecurityDevicesController,
    SecurityMfaMethodsController,
    SecurityOnpremController,
    SecurityWriteController,
    SecurityPreferencesController,
    Security2faController,
  ],
  providers: [
    SecurityService,
    SecurityWriteService,
    SecuritySessionsService,
    SecurityMfaService,
    SecurityMfaBackupCodesService,
    SecurityLockoutService,
    SecurityOnpremService,
    SecurityApiKeysService,
    SecuritySettingsService,
    SecurityPreferencesService,
    SameTenantUserGuard,
    PrismaService,
  ],
  exports: [SecurityService],
})
export class SecurityModule {}
