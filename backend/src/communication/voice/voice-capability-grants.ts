import { ForbiddenException, Logger } from '@nestjs/common';
import {
  VOICE_CAPABILITY_NOT_GRANTED,
  type VoiceCapability,
} from './voice-contact.constants';

/**
 * features/feature-09 FR-020 / FR-024 / OWNER-GRANT-001. Whether an actor holds
 * one voice capability for one school. Each capability is checked on its own:
 * holding communication.voice.call says nothing about communication.voice.record.
 * No grant source is decided, so the default source denies every request, and a
 * role label never grants a voice capability.
 *
 * Once the voice ids are added to COMMUNICATION_CAPABILITIES the integrator may
 * replace this with the shared COMM_CAPABILITY_GRANTS source; the per-capability
 * semantics must stay the same.
 */
export const VOICE_CAPABILITY_GRANTS = Symbol('VOICE_CAPABILITY_GRANTS');

export interface VoiceCapabilityRequest {
  tenantId: string;
  organizationId: string;
  actorId: string;
  capability: VoiceCapability;
}

export interface VoiceCapabilityGrantSource {
  isGranted(request: VoiceCapabilityRequest): Promise<boolean>;
}

export class DenyAllVoiceCapabilityGrants
  implements VoiceCapabilityGrantSource
{
  isGranted(): Promise<boolean> {
    return Promise.resolve(false);
  }
}

const logger = new Logger('VoiceCapability');

/** Refuses unless the source answers exactly `true`; a source failure refuses. */
export async function requireVoiceCapability(
  source: VoiceCapabilityGrantSource,
  request: VoiceCapabilityRequest,
): Promise<void> {
  let granted: unknown = false;
  try {
    granted = await source.isGranted(request);
  } catch {
    granted = false;
  }
  if (granted !== true) {
    // Rule 8: log the denial without tenant, actor or school identifiers.
    logger.warn(`Denied capability ${request.capability}`);
    throw new ForbiddenException({
      code: VOICE_CAPABILITY_NOT_GRANTED,
      message: 'This voice operation is not permitted',
    });
  }
}
