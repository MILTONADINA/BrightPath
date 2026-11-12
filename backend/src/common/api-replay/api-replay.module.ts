import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { PrismaModule } from '../../prisma/prisma.module';
import {
  API_REPLAY_HEADROOM_PORT,
  API_REPLAY_PROFILE_PORT,
  API_REPLAY_PROVIDER_PORT,
  NoApiReplayHeadroom,
  NoSignedReleaseProfile,
} from './api-replay-effect.ports';
import { ApiReplaySandboxEmailProvider } from './api-replay-email-provider.adapter';
import { EmailSandboxTransport } from '../../communication/email/email-sandbox-transport';
import { ApiReplayEffectBoundaryService } from './api-replay-effect-boundary.service';
import { ApiReplayReconciliationController } from './api-replay-reconciliation.controller';
import { ApiReplayReconciliationService } from './api-replay-reconciliation.service';
import { ApiReplayDispatchInterceptor } from './api-replay-dispatch.interceptor';
import { API_REPLAY_CONFIG } from './api-replay-dispatch.helper';
import { loadApiReplayConfig } from './api-replay-window.config';

/**
 * BPB-API-REPLAY (feature 56). Every port binding fails closed: no headroom,
 * no signed release profile (ADR-007 Proposed), and the provider is the
 * sandbox-only email adapter (OWNER-PROVIDER-001; no live key). The boundary
 * therefore denies every new effect until a signed profile exists, while an
 * already-reserved intent stays reconcilable.
 */
@Module({
  imports: [PrismaModule],
  controllers: [ApiReplayReconciliationController],
  providers: [
    ApiReplayEffectBoundaryService,
    ApiReplayReconciliationService,
    EmailSandboxTransport,
    {
      provide: API_REPLAY_PROVIDER_PORT,
      useClass: ApiReplaySandboxEmailProvider,
    },
    { provide: API_REPLAY_HEADROOM_PORT, useClass: NoApiReplayHeadroom },
    { provide: API_REPLAY_PROFILE_PORT, useClass: NoSignedReleaseProfile },
    // Named configuration only (O-56-1); an unadmitted retention refuses every
    // declared route with IDEMPOTENCY.WINDOW.NOT_CONFIGURED.
    {
      provide: API_REPLAY_CONFIG,
      useFactory: () => loadApiReplayConfig(process.env),
    },
    // FR-010: serves @ApiReplayPolicy routes through the intent primitive.
    { provide: APP_INTERCEPTOR, useClass: ApiReplayDispatchInterceptor },
  ],
  exports: [ApiReplayEffectBoundaryService],
})
export class ApiReplayModule {}
