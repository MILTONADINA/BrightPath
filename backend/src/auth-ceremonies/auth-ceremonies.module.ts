import { Module } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  ApplicationIntakeController,
  ApplicationProtectedFieldGuard,
} from './application-intake.controller';
import { ApplicationIntakeService } from './application-intake.service';
import { AuthAbuseBudgetService } from './auth-abuse-budget.service';
import { AuthCeremonyStore } from './auth-ceremony.store';
import { AuthorizationSnapshotService } from './authorization-snapshot.service';
import { ceremonyConfigProvider } from './ceremony-config.provider';
import { CeremonyReleaseGuard } from './ceremony-release.guard';
import { IdentityLinkController } from './identity-link.controller';
import { IdentityLinkService } from './identity-link.service';
import {
  CEREMONY_NOTIFIER,
  IDENTITY_PROVIDER_ADAPTER,
  UnavailableCeremonyNotifier,
  UnavailableIdentityProvider,
} from './identity-provider.adapter';
import { IdentityRepairService } from './identity-repair.service';
import { MfaCeremonyController } from './mfa-ceremony.controller';
import { MfaCeremonyService } from './mfa-ceremony.service';
import { OAuthCeremonyController } from './oauth-ceremony.controller';
import { RecoveryCompletionService } from './recovery-completion.service';
import { RecoveryController } from './recovery.controller';
import { RecoveryService } from './recovery.service';

/**
 * Feature 05 identity ceremonies. Every route is behind CeremonyReleaseGuard.
 * The provider and notifier bindings are the unavailable defaults: no live
 * provider keys are used by this build (degraded, never open).
 */
@Module({
  controllers: [
    RecoveryController,
    MfaCeremonyController,
    IdentityLinkController,
    ApplicationIntakeController,
    OAuthCeremonyController,
  ],
  providers: [
    PrismaService,
    ceremonyConfigProvider,
    CeremonyReleaseGuard,
    ApplicationProtectedFieldGuard,
    AuthAbuseBudgetService,
    AuthCeremonyStore,
    AuthorizationSnapshotService,
    RecoveryService,
    RecoveryCompletionService,
    MfaCeremonyService,
    IdentityLinkService,
    IdentityRepairService,
    ApplicationIntakeService,
    {
      provide: IDENTITY_PROVIDER_ADAPTER,
      useClass: UnavailableIdentityProvider,
    },
    { provide: CEREMONY_NOTIFIER, useClass: UnavailableCeremonyNotifier },
  ],
  exports: [
    RecoveryService,
    AuthorizationSnapshotService,
    CeremonyReleaseGuard,
  ],
})
export class AuthCeremoniesModule {}
