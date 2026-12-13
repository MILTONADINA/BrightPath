import { Module } from '@nestjs/common';
import { SecurityController } from './security.controller';
import { SecurityEventsController } from './security-events.controller';
import { SecurityLockoutsController } from './security-lockouts.controller';
import { SecurityLockoutsService } from './security-lockouts.service';
import { SecurityLockoutsGuard } from './security-lockouts.guard';
import { SecurityMfaController } from './security-mfa.controller';
import { SecurityDevicesController } from './security-devices.controller';
import { SecurityMfaMethodsController } from './security-mfa-methods.controller';
import { SecurityOnpremController } from './security-onprem.controller';
import { SecurityApiKeysController } from './security-api-keys.controller';
import { SecurityWriteController } from './security-write.controller';
import { PrincipalSessionRevokeController } from './principal-session-revoke.controller';
import { SecurityPreferencesController } from './security-preferences.controller';
import { Security2faController } from './security-2fa.controller';
import { SecurityLoginAttemptsController } from './security-login-attempts.controller';
import { SecurityMfaBackupCodesController } from './security-mfa-backup-codes.controller';
import { SecurityIncidentsController } from './security-incidents.controller';
import { SecurityVisitorsController } from './security-visitors.controller';
import { SecurityService } from './security.service';
import { SecurityWriteService } from './security-write.service';
import { SecuritySessionsService } from './security-sessions.service';
import { SecurityMfaService } from './security-mfa.service';
import { SecurityMfaMethodsService } from './security-mfa-methods.service';
import { SecurityMfaBackupCodesService } from './security-mfa-backup-codes.service';
import { SecurityLockoutService } from './security-lockout.service';
import { SecurityOnpremService } from './security-onprem.service';
import { SecurityApiKeysService } from './security-apikeys.service';
import { SecuritySettingsService } from './security-settings.service';
import { SecurityPreferencesService } from './security-preferences.service';
import { SecurityLoginAttemptsService } from './security-login-attempts.service';
import { SecurityIncidentsWriteService } from './security-incidents-write.service';
import { SecurityVisitorsWriteService } from './security-visitors-write.service';
import { SecurityDevicesService } from './security-devices.service';
import { Security2faService } from './security-2fa.service';
import { SameTenantUserGuard } from './same-tenant-user.guard';
import { ClientClaimsService } from './client-claims.service';
import { PrismaService } from '../prisma/prisma.service';
import { mfaVerifyBudgetProvider } from './mfa-verify-budget.helper';
import { familyControllersInBuild } from '../common/department-family-release.helper';

/**
 * Feature 13 FR-003 (LB-06-F15): the visitor and campus-incident prototypes
 * are security-family inventory (feature 33), absent from
 * FIRST_SCHOOL_PORTAL_V1, so a release-restricted runtime registers neither.
 * The account-security controllers above them are not family operations.
 */
export const SECURITY_FAMILY_CONTROLLERS = familyControllersInBuild(
  'BP-DEPT-SECURITY-001',
  [SecurityIncidentsController, SecurityVisitorsController],
);

@Module({
  controllers: [
    SecurityController,
    SecurityEventsController,
    SecurityLockoutsController,
    SecurityMfaController,
    SecurityDevicesController,
    SecurityMfaMethodsController,
    SecurityOnpremController,
    SecurityApiKeysController,
    SecurityWriteController,
    PrincipalSessionRevokeController,
    SecurityPreferencesController,
    Security2faController,
    SecurityLoginAttemptsController,
    SecurityMfaBackupCodesController,
    ...SECURITY_FAMILY_CONTROLLERS,
  ],
  providers: [
    SecurityService,
    SecurityLockoutsService,
    SecurityLockoutsGuard,
    SecurityWriteService,
    SecuritySessionsService,
    SecurityMfaService,
    SecurityMfaMethodsService,
    SecurityMfaBackupCodesService,
    SecurityLockoutService,
    SecurityOnpremService,
    SecurityApiKeysService,
    SecuritySettingsService,
    SecurityPreferencesService,
    SecurityLoginAttemptsService,
    SecurityIncidentsWriteService,
    SecurityVisitorsWriteService,
    SecurityDevicesService,
    Security2faService,
    // Feature 80 FR-019: telemetry-only client claims recorded on the device
    // routes. Provided here (stateless, over this module's PrismaService)
    // rather than importing SecurityKeysSupplyChainModule, so the security
    // module does not activate the operator key routes as a side effect.
    ClientClaimsService,
    SameTenantUserGuard,
    PrismaService,
    // SEC-018: per-principal TOTP / backup-code verification budget.
    mfaVerifyBudgetProvider,
  ],
  exports: [SecurityService],
})
export class SecurityModule {}
