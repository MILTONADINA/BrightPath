import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { ReleaseAuthorityModule } from '../release-authority/release-authority.module';
import { ReleaseAuthorityProfileReader } from '../release-authority/release-authority-profile-read.service';
import {
  RELEASE_ADMISSION_SET,
  ReleaseAdmissionSetModule,
} from '../release-authority/release-admission-set.provider';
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
import { PrismaTenantOwnerRecords } from '../auth/role-grants/tenant-owner-records.store';
import {
  uxOperationGrantsFor,
  uxReleaseCatalogueFor,
} from './verified-release-catalogue.adapter';
import {
  OPERATOR_ROSTER_MARK,
  OPERATOR_ROSTER_SOURCE,
} from '../auth/role-grants/authority-source.ports';
import { PrismaOperatorRosterMark } from '../auth/role-grants/operator-roster-mark.store';
import { InstalledOperatorRosterSource } from '../auth/role-grants/operator-roster.source';
import { RosterOperatorScreenAdmission } from './operator-screen-admission';

/**
 * Feature 41: capability projection and manual support handoffs. The release
 * catalogue and operation grants are the verified ADR-007 adapters only when
 * the boot source was installed from verified, recorded AC-012 inputs; else,
 * on a local development/test stack only, the staging adapters for the school
 * capabilities a verified signed staging manifest names (ADR-007 2a); otherwise
 * Unsigned/DenyAll (see verified-release-catalogue.adapter).
 */
@Module({
  imports: [PrismaModule, ReleaseAuthorityModule, ReleaseAdmissionSetModule],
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
      inject: [ReleaseAuthorityProfileReader, RELEASE_ADMISSION_SET],
      useFactory: uxReleaseCatalogueFor,
    },
    PrismaTenantOwnerRecords,
    // Feature 30 FR-094: the operator screens' roster check, as the routes read it.
    {
      provide: OPERATOR_ROSTER_SOURCE,
      useClass: InstalledOperatorRosterSource,
    },
    { provide: OPERATOR_ROSTER_MARK, useClass: PrismaOperatorRosterMark },
    RosterOperatorScreenAdmission,
    {
      provide: UX_OPERATION_GRANTS,
      inject: [
        PrismaService,
        ReleaseAuthorityProfileReader,
        RELEASE_ADMISSION_SET,
        PrismaTenantOwnerRecords,
        RosterOperatorScreenAdmission,
      ],
      useFactory: uxOperationGrantsFor,
    },
  ],
})
export class UxJourneysModule {}
