import { Module } from '@nestjs/common';
import { SecurityController } from './security.controller';
import { SecurityMfaController } from './security-mfa.controller';
import { SecurityMfaMethodsController } from './security-mfa-methods.controller';
import { SecurityOnpremController } from './security-onprem.controller';
import { SecurityWriteController } from './security-write.controller';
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
import { PrismaService } from '../prisma/prisma.service';

@Module({
  controllers: [
    SecurityController,
    SecurityMfaController,
    SecurityMfaMethodsController,
    SecurityOnpremController,
    SecurityWriteController,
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
    PrismaService,
  ],
  exports: [SecurityService],
})
export class SecurityModule {}
