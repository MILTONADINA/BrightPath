import { Module } from '@nestjs/common';
import { ItSupportController } from './it-support.controller';
import { ItSupportService } from './it-support.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  DENY_ALL_ICT_GRANT_SOURCE,
  ICT_GRANT_SOURCE,
} from '../common/capabilities/ict-support.capabilities';
import { IctReleaseGuard } from './tickets/ict-release.guard';
import { IctDevicesModule } from './devices/ict-devices.module';
import { IctServicesModule } from './services/ict-services.module';
import { IctIntegrationChangesModule } from './integration-changes/ict-integration-changes.module';
import { familyControllersInBuild } from '../common/department-family-release.helper';

/**
 * Feature 13 FR-003 (LB-06-F15): the ICT family (BP-DEPT-ICT-001) is
 * absent from FIRST_SCHOOL_PORTAL_V1, so a release-restricted runtime
 * registers none of these controllers (router 404, no OpenAPI path).
 */
export const IT_SUPPORT_CONTROLLERS = familyControllersInBuild(
  'BP-DEPT-ICT-001',
  [ItSupportController],
);

/**
 * Feature 20. The ICT grant source is deny-all until OWNER-GRANT-001 and
 * Feature 21 deliver the canonical grant model; replacing this provider is the
 * only way to grant an ICT capability. Groups g2 (devices) and g3 (services,
 * integration changes) add their controllers/providers here at integration.
 */
@Module({
  imports: [IctDevicesModule, IctServicesModule, IctIntegrationChangesModule],
  controllers: [...IT_SUPPORT_CONTROLLERS],
  providers: [
    ItSupportService,
    PrismaService,
    IctReleaseGuard,
    { provide: ICT_GRANT_SOURCE, useValue: DENY_ALL_ICT_GRANT_SOURCE },
  ],
  exports: [ItSupportService, ICT_GRANT_SOURCE, IctReleaseGuard],
})
export class ItSupportModule {}
