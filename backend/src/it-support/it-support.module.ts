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

/**
 * Feature 20. The ICT grant source is deny-all until OWNER-GRANT-001 and
 * Feature 21 deliver the canonical grant model; replacing this provider is the
 * only way to grant an ICT capability. Groups g2 (devices) and g3 (services,
 * integration changes) add their controllers/providers here at integration.
 */
@Module({
  imports: [IctDevicesModule, IctServicesModule, IctIntegrationChangesModule],
  controllers: [ItSupportController],
  providers: [
    ItSupportService,
    PrismaService,
    IctReleaseGuard,
    { provide: ICT_GRANT_SOURCE, useValue: DENY_ALL_ICT_GRANT_SOURCE },
  ],
  exports: [ItSupportService, ICT_GRANT_SOURCE, IctReleaseGuard],
})
export class ItSupportModule {}
