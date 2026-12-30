import { Module } from '@nestjs/common';
import { ICT_GRANT_SOURCE } from '../../common/capabilities/ict-support.capabilities';
import { IctAdminCapabilityGuard } from '../services/ict-admin-capability.guard';
import { IctReleaseAuthorityGuard } from '../services/ict-release-authority.guard';
import { IctIntegrationApplyService } from './ict-integration-apply.service';
import { IctIntegrationChangesController } from './ict-integration-changes.controller';
import { IctIntegrationChangesService } from './ict-integration-changes.service';
import {
  DisabledIctIntegrationProviderAdapter,
  ICT_INTEGRATION_PROVIDER_ADAPTER,
} from './ict-integration-provider.adapter';
import { StoredIctAdminGrantSource } from '../stored-ict-module-grant-sources';
import { familyControllersInBuild } from '../../common/department-family-release.helper';

/**
 * Feature 13 FR-003 (LB-06-F15): the ICT family (BP-DEPT-ICT-001) is
 * absent from FIRST_SCHOOL_PORTAL_V1, so a release-restricted runtime
 * registers none of these controllers (router 404, no OpenAPI path).
 */
export const ICT_INTEGRATION_CHANGES_CONTROLLERS = familyControllersInBuild(
  'BP-DEPT-ICT-001',
  [IctIntegrationChangesController],
);

/**
 * Feature 20 US-20.5 / FR-012. The provider adapter is bound to the disabled
 * implementation (O-20-1: no product route configures a provider).
 * ICT_GRANT_SOURCE reads stored named school grants (feature 30 FR-073); the
 * release guard still answers every route disabled.
 */
@Module({
  controllers: [...ICT_INTEGRATION_CHANGES_CONTROLLERS],
  providers: [
    IctIntegrationChangesService,
    IctIntegrationApplyService,
    IctAdminCapabilityGuard,
    IctReleaseAuthorityGuard,
    { provide: ICT_GRANT_SOURCE, useClass: StoredIctAdminGrantSource },
    {
      provide: ICT_INTEGRATION_PROVIDER_ADAPTER,
      useClass: DisabledIctIntegrationProviderAdapter,
    },
  ],
})
export class IctIntegrationChangesModule {}
