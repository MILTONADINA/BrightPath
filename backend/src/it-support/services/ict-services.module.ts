import { Module } from '@nestjs/common';
import {
  DENY_ALL_ICT_GRANT_SOURCE,
  ICT_GRANT_SOURCE,
} from '../../common/capabilities/ict-support.capabilities';
import { IctAdminCapabilityGuard } from './ict-admin-capability.guard';
import { IctReleaseAuthorityGuard } from './ict-release-authority.guard';
import { IctServicesController } from './ict-services.controller';
import { IctServicesService } from './ict-services.service';

/**
 * Feature 20 US-20.4 / FR-013. PrismaService and AuditService come from their
 * @Global modules. ICT_GRANT_SOURCE is bound to the deny-all source
 * (OWNER-GRANT-001 undecided), so every route refuses by default; Feature 21
 * replaces the binding.
 */
@Module({
  controllers: [IctServicesController],
  providers: [
    IctServicesService,
    IctAdminCapabilityGuard,
    IctReleaseAuthorityGuard,
    { provide: ICT_GRANT_SOURCE, useValue: DENY_ALL_ICT_GRANT_SOURCE },
  ],
  exports: [IctServicesService],
})
export class IctServicesModule {}
