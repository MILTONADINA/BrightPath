import { Module } from '@nestjs/common';
import { LmsOfflineExperienceModule } from '../lms/lms-offline-experience.module';
import { OfflineController } from './offline.controller';
import { OfflineLmsPackGate } from './offline-lms-gate.helper';
import { OfflinePacksService } from './offline-packs.service';
import { OfflinePreloadController } from './offline-preload.controller';
import { OfflinePreloadService } from './offline-preload.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Legacy offline routes. Imports LmsOfflineExperienceModule for the feature-69
 * profile, capability source and FR-012 counter store (one-way dependency).
 */
@Module({
  imports: [LmsOfflineExperienceModule],
  controllers: [OfflineController, OfflinePreloadController],
  providers: [
    OfflinePacksService,
    OfflinePreloadService,
    OfflineLmsPackGate,
    PrismaService,
  ],
})
export class OfflineModule {}
