import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { ReleaseAuthorityModule } from '../release-authority/release-authority.module';
import { ReleaseAuthorityProfileReader } from '../release-authority/release-authority-profile-read.service';
import { SupportHandoffsController } from './support-handoffs.controller';
import { SupportHandoffsService } from './support-handoffs.service';
import { UxJourneysCapabilitiesController } from './ux-journeys-capabilities.controller';
import { UxJourneysCapabilitiesService } from './ux-journeys-capabilities.service';
import {
  DenyAllUxJourneysCapabilityGrants,
  UX_JOURNEYS_CAPABILITY_GRANTS,
} from './ux-journeys-capability-grants.port';
import {
  UX_OPERATION_GRANTS,
  UX_RELEASE_CATALOGUE,
} from './release-catalogue.port';
import {
  uxOperationGrantsFor,
  uxReleaseCatalogueFor,
} from './verified-release-catalogue.adapter';

/**
 * Feature 41: capability projection and manual support handoffs. The release
 * catalogue and operation grants are the verified ADR-007 adapters only when
 * the boot source was installed from verified, recorded AC-012 inputs;
 * otherwise they stay Unsigned/DenyAll (see verified-release-catalogue.adapter).
 */
@Module({
  imports: [PrismaModule, ReleaseAuthorityModule],
  controllers: [UxJourneysCapabilitiesController, SupportHandoffsController],
  providers: [
    UxJourneysCapabilitiesService,
    SupportHandoffsService,
    {
      provide: UX_JOURNEYS_CAPABILITY_GRANTS,
      useClass: DenyAllUxJourneysCapabilityGrants,
    },
    {
      provide: UX_RELEASE_CATALOGUE,
      inject: [ReleaseAuthorityProfileReader],
      useFactory: uxReleaseCatalogueFor,
    },
    {
      provide: UX_OPERATION_GRANTS,
      inject: [PrismaService, ReleaseAuthorityProfileReader],
      useFactory: uxOperationGrantsFor,
    },
  ],
})
export class UxJourneysModule {}
