import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { SupportHandoffsController } from './support-handoffs.controller';
import { SupportHandoffsService } from './support-handoffs.service';
import { UxJourneysCapabilitiesController } from './ux-journeys-capabilities.controller';
import { UxJourneysCapabilitiesService } from './ux-journeys-capabilities.service';
import {
  DenyAllUxJourneysCapabilityGrants,
  UX_JOURNEYS_CAPABILITY_GRANTS,
} from './ux-journeys-capability-grants.port';
import {
  DenyAllUxOperationGrants,
  UnsignedUxReleaseCatalogue,
  UX_OPERATION_GRANTS,
  UX_RELEASE_CATALOGUE,
} from './release-catalogue.port';

/** Feature 41: capability projection and manual support handoffs. */
@Module({
  imports: [PrismaModule],
  controllers: [UxJourneysCapabilitiesController, SupportHandoffsController],
  providers: [
    UxJourneysCapabilitiesService,
    SupportHandoffsService,
    {
      provide: UX_JOURNEYS_CAPABILITY_GRANTS,
      useClass: DenyAllUxJourneysCapabilityGrants,
    },
    { provide: UX_RELEASE_CATALOGUE, useClass: UnsignedUxReleaseCatalogue },
    { provide: UX_OPERATION_GRANTS, useClass: DenyAllUxOperationGrants },
  ],
})
export class UxJourneysModule {}
