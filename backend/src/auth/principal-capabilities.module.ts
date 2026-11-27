import { Module } from '@nestjs/common';
import { PrincipalCapabilitiesController } from './principal-capabilities.controller';
import { PrincipalAccessController } from './principal-access.controller';
import { PrincipalExitFenceCronController } from './principal-exit-fence-cron.controller';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
import { PrincipalCapabilityGuard } from './principal-capabilities.guard';
import { PrincipalCapabilitiesService } from './principal-capabilities.service';
import { PrincipalGrantTransitionsService } from './principal-grant-transitions.service';
import { PrincipalAccessAdminService } from './principal-access-admin.service';
import {
  PRINCIPAL_GRANT_NOTIFIER,
  UnconfiguredGrantNotifier,
} from './principal-grant-delivery.helper';

/**
 * FEATURE-30 principal capabilities: effective-dated scoped grants, the shared
 * fail-closed policy and the grant lifecycle. The notifier is an adapter port;
 * no live provider is wired here (feature 09 owns delivery providers).
 */
@Module({
  controllers: [
    PrincipalCapabilitiesController,
    PrincipalAccessController,
    PrincipalExitFenceCronController,
  ],
  providers: [
    PrincipalCapabilityGuard,
    CronSecretGuard,
    PrincipalCapabilitiesService,
    PrincipalGrantTransitionsService,
    PrincipalAccessAdminService,
    { provide: PRINCIPAL_GRANT_NOTIFIER, useClass: UnconfiguredGrantNotifier },
  ],
  exports: [PrincipalCapabilitiesService, PrincipalAccessAdminService],
})
export class PrincipalCapabilitiesModule {}
