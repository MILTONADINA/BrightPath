import { Module } from '@nestjs/common';
import { OfflineController } from './offline.controller';
import { OfflinePacksService } from './offline-packs.service';
import { OfflinePreloadController } from './offline-preload.controller';
import { OfflinePreloadService } from './offline-preload.service';
import { OfflineRecoveryController } from './offline-recovery.controller';
import { PrismaService } from '../prisma/prisma.service';
import {
  OFFLINE_RECOVERY_ISSUANCE,
  OfflineRecoveryIssuancePolicy,
} from './offline-recovery-issuance.helper';
import { OfflineBoundariesController } from './offline-boundaries.controller';
import { OfflineBoundariesHelper } from './offline-boundaries.helper';

@Module({
  controllers: [
    OfflineController,
    OfflinePreloadController,
    OfflineRecoveryController,
    OfflineBoundariesController,
  ],
  providers: [
    OfflinePacksService,
    OfflinePreloadService,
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
  ],
})
export class OfflineModule {}
