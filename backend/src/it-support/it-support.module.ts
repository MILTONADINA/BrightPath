import { Module } from '@nestjs/common';
import { ItSupportController } from './it-support.controller';
import { ItSupportService } from './it-support.service';
import { PrismaService } from '../prisma/prisma.service';
import { ICT_GRANT_SOURCE } from '../common/capabilities/ict-support.capabilities';
import { IctReleaseGuard } from './tickets/ict-release.guard';
import { StoredIctGrantSource } from './tickets/stored-ict-grant-source';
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
 * Feature 20. The ticket desk's ICT grants are the stored named school grants
 * (feature 30 FR-073). Groups g2 (devices) and g3 (services, integration
 * changes) keep their own deny-all sources.
 */
@Module({
  imports: [IctDevicesModule, IctServicesModule, IctIntegrationChangesModule],
  controllers: [...IT_SUPPORT_CONTROLLERS],
  providers: [
    ItSupportService,
    PrismaService,
    IctReleaseGuard,
    { provide: ICT_GRANT_SOURCE, useClass: StoredIctGrantSource },
  ],
  exports: [ItSupportService, ICT_GRANT_SOURCE, IctReleaseGuard],
})
export class ItSupportModule {}
