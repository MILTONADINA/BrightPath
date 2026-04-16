import { Module } from '@nestjs/common';
import { SecurityController } from './security.controller';
import { SecurityService } from './security.service';
import { SecuritySessionsService } from './security-sessions.service';
import { SecurityMfaService } from './security-mfa.service';
import { SecurityLockoutService } from './security-lockout.service';
import { PrismaService } from '../prisma/prisma.service';

@Module({
  controllers: [SecurityController],
  providers: [
    SecurityService,
    SecuritySessionsService,
    SecurityMfaService,
    SecurityLockoutService,
    PrismaService,
  ],
  exports: [SecurityService],
})
export class SecurityModule {}
