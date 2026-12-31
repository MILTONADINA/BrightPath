import { Module } from '@nestjs/common';
import { ICT_GRANT_SOURCE } from '../../common/capabilities/ict-support.capabilities';
import { IctAdminCapabilityGuard } from './ict-admin-capability.guard';
import { IctReleaseAuthorityGuard } from './ict-release-authority.guard';
import { IctServicesController } from './ict-services.controller';
import { IctServicesService } from './ict-services.service';
import { StoredIctAdminGrantSource } from '../stored-ict-module-grant-sources';
import { familyControllersInBuild } from '../../common/department-family-release.helper';

/**
 * Feature 13 FR-003 (LB-06-F15): the ICT family (BP-DEPT-ICT-001) is
 * absent from FIRST_SCHOOL_PORTAL_V1, so a release-restricted runtime
 * registers none of these controllers (router 404, no OpenAPI path).
 */
export const ICT_SERVICES_CONTROLLERS = familyControllersInBuild(
  'BP-DEPT-ICT-001',
  [IctServicesController],
);

/**
 * Feature 20 US-20.4 / FR-013. PrismaService and AuditService come from their
 * @Global modules. ICT_GRANT_SOURCE reads stored named school grants (feature
 * 30 FR-073); the release guard still answers every route disabled.
 */
@Module({
  controllers: [...ICT_SERVICES_CONTROLLERS],
  providers: [
    IctServicesService,
    IctAdminCapabilityGuard,
    IctReleaseAuthorityGuard,
    { provide: ICT_GRANT_SOURCE, useClass: StoredIctAdminGrantSource },
  ],
  exports: [IctServicesService],
})
export class IctServicesModule {}
