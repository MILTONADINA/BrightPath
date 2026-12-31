import { Module } from '@nestjs/common';
import { PostgresThrottlerStorage } from '../cache/postgres-throttler.storage';
import { PrismaModule } from '../prisma/prisma.module';
import { LmsEvidenceModule } from './evidence/lms-evidence.module';
import { LmsOfflineCapabilityService } from './lms-offline-capability.service';
import { LmsOfflineChannelService } from './lms-offline-channel.service';
import {
  LMS_RETAINED_EVIDENCE_SOURCE,
  LmsOfflineClaimsService,
  noRetainedEvidenceSource,
} from './lms-offline-claims.service';
import { LmsOfflineClaimsController } from './lms-offline-claims.controller';
import { LmsOfflineContentController } from './lms-offline-content.controller';
import { LmsOfflineExperienceController } from './lms-offline-experience.controller';
import { LmsOfflineLeaseService } from './lms-offline-lease.service';
import { LmsOfflineManifestController } from './lms-offline-manifest.controller';
import { LmsOfflineManifestService } from './lms-offline-manifest.service';
import { LmsOfflineMediaService } from './lms-offline-media.service';
import { LmsOfflinePreloadService } from './lms-offline-preload.service';
import {
  LMS_OFFLINE_PROFILE,
  lmsOfflineProfileProvider,
} from './lms-offline-profile';
import {
  LMS_OFFLINE_QUIZ_SOURCE,
  LmsOfflineQuizService,
  noOfflineQuizSource,
} from './lms-offline-quiz.service';
import {
  LMS_STORAGE_POLICY_SOURCE,
  LmsOfflineTransferService,
} from './lms-offline-transfer.service';
import { reservationPolicy } from './lms-reservation-policy';

/**
 * Feature 69 (BPB-LMS-OFFLINE-EXPERIENCE): dormant, non-activating server
 * primitives. The reservation ceiling grants nothing: the bound profile
 * admits no operation and the capability source grants nothing.
 */
@Module({
  imports: [PrismaModule, LmsEvidenceModule],
  controllers: [
    LmsOfflineExperienceController,
    LmsOfflineContentController,
    LmsOfflineClaimsController,
    // GET /offline/preload (FR-001). The legacy OfflinePreloadController is
    // no longer registered in OfflineModule, so this is the only handler.
    LmsOfflineManifestController,
  ],
  providers: [
    lmsOfflineProfileProvider,
    PostgresThrottlerStorage,
    LmsOfflineCapabilityService,
    LmsOfflinePreloadService,
    LmsOfflineLeaseService,
    LmsOfflineManifestService,
    LmsOfflineQuizService,
    LmsOfflineMediaService,
    LmsOfflineTransferService,
    LmsOfflineClaimsService,
    LmsOfflineChannelService,
    { provide: LMS_OFFLINE_QUIZ_SOURCE, useValue: noOfflineQuizSource },
    { provide: LMS_STORAGE_POLICY_SOURCE, useValue: reservationPolicy },
    {
      provide: LMS_RETAINED_EVIDENCE_SOURCE,
      useValue: noRetainedEvidenceSource,
    },
  ],
  // The profile, capability source and counter store are exported so the
  // legacy OfflineModule routes (packs, PWA install) run the same profile,
  // capability and FR-012 rate-limit guards. OfflineModule imports this
  // module; this module imports nothing from offline/, so no cycle exists.
  exports: [
    LmsOfflineTransferService,
    LmsOfflineChannelService,
    LMS_OFFLINE_PROFILE,
    LmsOfflineCapabilityService,
    PostgresThrottlerStorage,
  ],
})
export class LmsOfflineExperienceModule {}
