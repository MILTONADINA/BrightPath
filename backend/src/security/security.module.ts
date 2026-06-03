import { Module } from '@nestjs/common';
import { SecurityController } from './security.controller';
import { SecurityMfaController } from './security-mfa.controller';
import { SecurityService } from './security.service';
import { SecuritySessionsService } from './security-sessions.service';
import { SecurityMfaService } from './security-mfa.service';
import { SecurityMfaBackupCodesService } from './security-mfa-backup-codes.service';
import { SecurityLockoutService } from './security-lockout.service';
import { PrismaService } from '../prisma/prisma.service';

@Module({
  controllers: [SecurityController, SecurityMfaController],
  providers: [
    SecurityService,
    SecuritySessionsService,
    SecurityMfaService,
    SecurityMfaBackupCodesService,
    SecurityLockoutService,
    PrismaService,
  ],
  exports: [SecurityService],
})
export class SecurityModule {}
