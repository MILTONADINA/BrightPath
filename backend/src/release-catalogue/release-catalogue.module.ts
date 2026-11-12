import { Module } from '@nestjs/common';
import { DiscoveryModule } from '@nestjs/core';
import { PrismaModule } from '../prisma/prisma.module';
import { BACKEND_ARTIFACT_MEMBER, RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';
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
    { provide: RELEASE_CATALOGUE_ENTRIES_TOKEN, useValue: RELEASE_CATALOGUE_ENTRIES },
    { provide: RELEASE_CATALOGUE_DIGEST, useValue: catalogueDigest(RELEASE_CATALOGUE_ENTRIES) },
    { provide: RELEASE_ARTIFACT_MEMBERS, useValue: [BACKEND_ARTIFACT_MEMBER] },
    ReleaseCatalogueAdmissionService,
    ReleaseCatalogueGateService,
    ReleaseCatalogueStartupService,
  ],
  exports: [ReleaseCatalogueGateService, ReleaseCatalogueStartupService],
})
export class ReleaseCatalogueModule {}
