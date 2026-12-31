import { Module } from '@nestjs/common';
import { LmsOfflineExperienceModule } from '../lms/lms-offline-experience.module';
import { OfflineController } from './offline.controller';
import { OfflineLmsPackGate } from './offline-lms-gate.helper';
import { OfflinePacksService } from './offline-packs.service';
import { OfflinePreloadService } from './offline-preload.service';
import { OfflineRecoveryController } from './offline-recovery.controller';
import { OfflinePreloadDatasetService } from './offline-preload-dataset.service';
import { OfflinePreloadDatasetController } from './offline-preload-dataset.controller';
import { PrismaService } from '../prisma/prisma.service';
import {
  OFFLINE_RECOVERY_ISSUANCE,
  OfflineRecoveryIssuancePolicy,
} from './offline-recovery-issuance.helper';
import { OfflineBoundariesController } from './offline-boundaries.controller';
import { OfflineBoundariesHelper } from './offline-boundaries.helper';
import { OfflineEnvelopeAdmissionHelper } from './offline-envelope-admission.helper';
import { OfflineBoundaryAdminController } from './offline-boundary-admin.controller';
import { OfflineBoundaryAdminService } from './offline-boundary-admin.service';

/**
 * Legacy offline routes. Imports LmsOfflineExperienceModule for the feature-69
 * profile, capability source and FR-012 counter store (one-way dependency).
 */
@Module({
  imports: [LmsOfflineExperienceModule],
  // GET /offline/preload migrated onto the feature-69 preload authorization
  // (LmsOfflineManifestController, FR-001); the legacy unscoped staff bundle
  // handler (OfflinePreloadController) is no longer registered.
  controllers: [
    OfflineController,
    OfflineRecoveryController,
    OfflineBoundariesController,
    OfflineBoundaryAdminController,
    OfflinePreloadDatasetController,
  ],
  providers: [
    OfflinePacksService,
    OfflinePreloadService,
    OfflinePreloadDatasetService,
    OfflineLmsPackGate,
    PrismaService,
    {
      // Feature 28: service-side profile admission + issuance stamp. Built on
      // the policy input in force (non-activating until ADR-007).
      provide: OFFLINE_RECOVERY_ISSUANCE,
      useFactory: (prisma: PrismaService) =>
        new OfflineRecoveryIssuancePolicy(prisma),
      inject: [PrismaService],
    },
    OfflineBoundariesHelper,
    OfflineBoundaryAdminService,
    // Feature 39 FR-001: admitted offline-envelope registry (empty under LB-18).
    OfflineEnvelopeAdmissionHelper,
  ],
})
export class OfflineModule {}
