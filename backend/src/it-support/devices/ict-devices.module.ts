import { Module } from '@nestjs/common';
import {
  DENY_ALL_ICT_GRANT_SOURCE,
  ICT_GRANT_SOURCE,
} from '../../common/capabilities/ict-support.capabilities';
import { PrismaService } from '../../prisma/prisma.service';
import { IctDevicesController } from './ict-devices.controller';
import { IctDevicesReleaseGuard } from './ict-devices-release.guard';
import { IctDevicesService } from './ict-devices.service';

/**
 * BP-ICT-DEVICE-INVENTORY-001. AuditService comes from the @Global AuditModule.
 * The grant source is deny-all until OWNER-GRANT-001 is decided and Feature 21
 * supplies a real source under the same token.
 */
@Module({
  controllers: [IctDevicesController],
  providers: [
    IctDevicesService,
    IctDevicesReleaseGuard,
    PrismaService,
    { provide: ICT_GRANT_SOURCE, useValue: DENY_ALL_ICT_GRANT_SOURCE },
  ],
})
export class IctDevicesModule {}
