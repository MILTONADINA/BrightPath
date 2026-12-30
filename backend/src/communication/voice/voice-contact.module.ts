import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import {
  DisabledVoiceCallAdapter,
  VOICE_CALL_ADAPTER,
} from './voice-call.adapter';
import {
  DenyAllVoiceCapabilityGrants,
  VOICE_CAPABILITY_GRANTS,
} from './voice-capability-grants';
import {
  DisabledVoiceChannelProfileSource,
  VOICE_CHANNEL_PROFILE,
} from './voice-channel-profile';
import { VoiceContactService } from './voice-contact.service';

/**
 * features/feature-09 FR-020 / FR-022. Binds the voice boundary to its disabled
 * defaults: no provider profile, no capability grants, no provider adapter. No
 * controller is registered; a future route must answer the registered
 * disabled-operation response (O-53-4) until the operation is admitted.
 * Replacing any of these bindings requires an owner decision
 * (OWNER-PROVIDER-001, OWNER-GRANT-001, LB-08); installing a provider SDK alone
 * changes nothing here.
 */
@Module({
  imports: [PrismaModule],
  providers: [
    VoiceContactService,
    {
      provide: VOICE_CHANNEL_PROFILE,
      useClass: DisabledVoiceChannelProfileSource,
    },
    {
      provide: VOICE_CAPABILITY_GRANTS,
      useClass: DenyAllVoiceCapabilityGrants,
    },
    { provide: VOICE_CALL_ADAPTER, useClass: DisabledVoiceCallAdapter },
  ],
  exports: [VoiceContactService],
})
export class VoiceContactModule {}
