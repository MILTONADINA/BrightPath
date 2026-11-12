import { Module } from '@nestjs/common';
import {
  DENY_ALL_ICT_GRANT_SOURCE,
  ICT_GRANT_SOURCE,
} from '../../common/capabilities/ict-support.capabilities';
import { IctAdminCapabilityGuard } from '../services/ict-admin-capability.guard';
import { IctReleaseAuthorityGuard } from '../services/ict-release-authority.guard';
import { IctIntegrationApplyService } from './ict-integration-apply.service';
import { IctIntegrationChangesController } from './ict-integration-changes.controller';
import { IctIntegrationChangesService } from './ict-integration-changes.service';
import {
  DisabledIctIntegrationProviderAdapter,
  ICT_INTEGRATION_PROVIDER_ADAPTER,
} from './ict-integration-provider.adapter';

/**
 * Feature 20 US-20.5 / FR-012. The provider adapter is bound to the disabled
 * implementation (O-20-1: no product route configures a provider).
 * ICT_GRANT_SOURCE is bound to the deny-all source (OWNER-GRANT-001), so every
 * route refuses by default.
 */
@Module({
  controllers: [IctIntegrationChangesController],
  providers: [
    IctIntegrationChangesService,
    IctIntegrationApplyService,
    IctAdminCapabilityGuard,
    IctReleaseAuthorityGuard,
    { provide: ICT_GRANT_SOURCE, useValue: DENY_ALL_ICT_GRANT_SOURCE },
    {
      provide: ICT_INTEGRATION_PROVIDER_ADAPTER,
      useClass: DisabledIctIntegrationProviderAdapter,
    },
  ],
})
export class IctIntegrationChangesModule {}
