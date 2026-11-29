import { Module } from '@nestjs/common';
import {
  DENY_ALL_ICT_GRANT_SOURCE,
  ICT_GRANT_SOURCE,
} from '../../common/capabilities/ict-support.capabilities';
import { PrismaService } from '../../prisma/prisma.service';
import { IctDevicesController } from './ict-devices.controller';
import { IctDevicesReleaseGuard } from './ict-devices-release.guard';
import { IctDevicesService } from './ict-devices.service';
import { familyControllersInBuild } from '../../common/department-family-release.helper';

/**
 * Feature 13 FR-003 (LB-06-F15): the ICT family (BP-DEPT-ICT-001) is
 * absent from FIRST_SCHOOL_PORTAL_V1, so a release-restricted runtime
 * registers none of these controllers (router 404, no OpenAPI path).
 */
export const ICT_DEVICES_CONTROLLERS = familyControllersInBuild(
  'BP-DEPT-ICT-001',
  [IctDevicesController],
);

/**
 * BP-ICT-DEVICE-INVENTORY-001. AuditService comes from the @Global AuditModule.
 * The grant source is deny-all until OWNER-GRANT-001 is decided and Feature 21
 * supplies a real source under the same token.
 */
@Module({
  controllers: [...ICT_DEVICES_CONTROLLERS],
  providers: [
    IctDevicesService,
    IctDevicesReleaseGuard,
    PrismaService,
    { provide: ICT_GRANT_SOURCE, useValue: DENY_ALL_ICT_GRANT_SOURCE },
  ],
})
export class IctDevicesModule {}
