import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import {
  API_REPLAY_HEADROOM_PORT,
  API_REPLAY_PROFILE_PORT,
  API_REPLAY_PROVIDER_PORT,
  NoApiReplayHeadroom,
  NoSignedReleaseProfile,
  UnconfiguredApiReplayProvider,
} from './api-replay-effect.ports';
import { ApiReplayEffectBoundaryService } from './api-replay-effect-boundary.service';
import { ApiReplayReconciliationController } from './api-replay-reconciliation.controller';
import { ApiReplayReconciliationService } from './api-replay-reconciliation.service';

/** BPB-API-REPLAY (feature 56). Every port binding fails closed. */
@Module({
  imports: [PrismaModule],
  controllers: [ApiReplayReconciliationController],
  providers: [
    ApiReplayEffectBoundaryService,
    ApiReplayReconciliationService,
    {
      provide: API_REPLAY_PROVIDER_PORT,
      useClass: UnconfiguredApiReplayProvider,
    },
    { provide: API_REPLAY_HEADROOM_PORT, useClass: NoApiReplayHeadroom },
    { provide: API_REPLAY_PROFILE_PORT, useClass: NoSignedReleaseProfile },
  ],
  exports: [ApiReplayEffectBoundaryService],
})
export class ApiReplayModule {}
