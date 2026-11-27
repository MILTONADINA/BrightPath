import { Module } from '@nestjs/common';
import { DiscoveryModule, DiscoveryService } from '@nestjs/core';
import { discoverReleaseControllers } from './adr007-release-inventory.helper';
import {
  excludeNonAdmittedHandlers,
  parseReleaseBuildAllowlist,
} from './adr007-release-exclusion.helper';
import { PrismaModule } from '../prisma/prisma.module';
import {
  BACKEND_ARTIFACT_MEMBER,
  RELEASE_CATALOGUE_ENTRIES,
} from './release-catalogue.entries';
import { ReleaseCatalogueAdmissionService } from './release-catalogue-admission.service';
import { ReleaseCatalogueGateService } from './release-catalogue-gate.service';
import { ReleaseCatalogueStartupService } from './release-catalogue-startup.service';
import {
  catalogueDigest,
  RELEASE_ARTIFACT_MEMBERS,
  RELEASE_CATALOGUE_DIGEST,
  RELEASE_CATALOGUE_ENTRIES_TOKEN,
} from './release-catalogue.tokens';

/**
 * Feature 39 (FR-007, FR-008, FR-012, US-39.3): the typed release catalogue,
 * its startup totality check and the per-request catalogue gate consumed by
 * the global ReleaseOperationGuard. Adds no route.
 */
@Module({
  imports: [DiscoveryModule, PrismaModule],
  providers: [
    // The catalogue and its digest are never narrowed by the build allowlist:
    // a signed profile binds to the complete catalogue digest, so process
    // environment must not change what the signature covers. The allowlist
    // only removes mounted handlers (subtractive, below).
    {
      provide: RELEASE_CATALOGUE_ENTRIES_TOKEN,
      useValue: RELEASE_CATALOGUE_ENTRIES,
    },
    {
      provide: RELEASE_CATALOGUE_DIGEST,
      useValue: catalogueDigest(RELEASE_CATALOGUE_ENTRIES),
    },
    { provide: RELEASE_ARTIFACT_MEMBERS, useValue: [BACKEND_ARTIFACT_MEMBER] },
    ReleaseCatalogueAdmissionService,
    ReleaseCatalogueGateService,
    ReleaseCatalogueStartupService,
  ],
  exports: [ReleaseCatalogueGateService, ReleaseCatalogueStartupService],
})
export class ReleaseCatalogueModule {
  constructor(discovery: DiscoveryService) {
    const allowlist = parseReleaseBuildAllowlist(
      process.env.RELEASE_BUILD_ALLOWLIST_JSON,
    );
    if (allowlist === null) return;
    const controllers = discovery
      .getControllers()
      .flatMap(({ metatype }) => (metatype?.prototype ? [metatype] : []));
    excludeNonAdmittedHandlers(
      discoverReleaseControllers(controllers),
      RELEASE_CATALOGUE_ENTRIES,
      allowlist,
    );
  }
}
