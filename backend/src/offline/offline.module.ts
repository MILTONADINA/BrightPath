import { Module } from '@nestjs/common';
import { LmsOfflineExperienceModule } from '../lms/lms-offline-experience.module';
import { OfflineController } from './offline.controller';
import { OfflineLmsPackGate } from './offline-lms-gate.helper';
import { OfflinePacksService } from './offline-packs.service';
import { OfflinePreloadService } from './offline-preload.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Legacy offline routes. Imports LmsOfflineExperienceModule for the feature-69
 * profile, capability source and FR-012 counter store (one-way dependency).
 */
@Module({
  imports: [LmsOfflineExperienceModule],
  // GET /offline/preload migrated onto the feature-69 preload authorization
  // (LmsOfflineManifestController, FR-001); the legacy unscoped staff bundle
  // handler (OfflinePreloadController) is no longer registered.
  controllers: [OfflineController],
  providers: [
    OfflinePacksService,
    OfflinePreloadService,
    OfflineLmsPackGate,
    PrismaService,
  ],
})
export class OfflineModule {}
