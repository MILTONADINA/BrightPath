import { ServiceUnavailableException } from '@nestjs/common';
import {
  VOICE_CHANNEL_DISABLED,
  VOICE_RECORDING_DISABLED,
} from './voice-contact.constants';

/**
 * features/feature-09 FR-020 / FR-022. The provider boundary for click-to-call
 * and recording. No voice provider is approved (OWNER-PROVIDER-001), so there is
 * no provider implementation and no fake provider here: the bound adapter refuses
 * every request before any effect, and nothing is queued or metered.
 *
 * The dial target is handed only to the adapter. The service never returns it to
 * the caller, so a successful bridge would not reveal the number to the staff
 * client either.
 */
export const VOICE_CALL_ADAPTER = Symbol('VOICE_CALL_ADAPTER');

export interface VoiceCallRequest {
  tenantId: string;
  organizationId: string;
  actorId: string;
  intentId: string;
  providerProfileId: string;
  purpose: string;
  /** E.164-like number resolved server-side from the current relationship. */
  dialTarget: string;
}

export interface VoiceRecordingRequest {
  tenantId: string;
  organizationId: string;
  actorId: string;
  intentId: string;
  providerProfileId: string;
  providerCallId: string;
}

export interface VoiceCallAdapter {
  placeCall(request: VoiceCallRequest): Promise<{ providerCallId: string }>;
  startRecording(
    request: VoiceRecordingRequest,
  ): Promise<{ providerRecordingId: string }>;
}

export function voiceChannelDisabledError(): ServiceUnavailableException {
  return new ServiceUnavailableException({
    code: VOICE_CHANNEL_DISABLED,
    message: 'Voice contact is not available',
  });
}

export function voiceRecordingDisabledError(): ServiceUnavailableException {
  return new ServiceUnavailableException({
    code: VOICE_RECORDING_DISABLED,
    message: 'Call recording is not available',
  });
}

/** The only adapter wired until a voice provider is approved. */
export class DisabledVoiceCallAdapter implements VoiceCallAdapter {
  placeCall(_request: VoiceCallRequest): Promise<never> {
    return Promise.reject(voiceChannelDisabledError());
  }

  startRecording(_request: VoiceRecordingRequest): Promise<never> {
    return Promise.reject(voiceRecordingDisabledError());
  }
}
