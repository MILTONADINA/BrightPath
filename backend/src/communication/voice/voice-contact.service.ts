import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import {
  VOICE_CALL_ADAPTER,
  voiceChannelDisabledError,
  voiceRecordingDisabledError,
  type VoiceCallAdapter,
} from './voice-call.adapter';
import {
  VOICE_CAPABILITY_GRANTS,
  requireVoiceCapability,
  type VoiceCapabilityGrantSource,
} from './voice-capability-grants';
import {
  VOICE_CHANNEL_PROFILE,
  isAdmittedVoiceProfile,
  type VoiceChannelProfile,
  type VoiceChannelProfileSource,
} from './voice-channel-profile';
import {
  VOICE_CALL_CAPABILITY,
  VOICE_RECORD_CAPABILITY,
} from './voice-contact.constants';
import {
  assertSchoolInActorScope,
  assertVoiceCallPurpose,
  resolveVoiceDialTarget,
} from './voice-contact-relationship.helper';

export interface VoiceContactActor {
  tenantId: string;
  actorId: string;
  organizationScope?: ActorOrganizationScope;
}

export interface VoiceCallIntent {
  intentId: string;
  organizationId: string;
  learnerRef: string;
  guardianRef: string;
  purpose: string;
}

export interface VoiceRecordingIntent extends VoiceCallIntent {
  providerCallId: string;
}

/**
 * features/feature-09 FR-020 (BP-COMMS-VOICE-CONTACT-001), FR-022.
 *
 * Order of refusal, cheapest and least revealing first:
 *  1. no admitted voice provider profile  -> VOICE_CHANNEL_DISABLED (no read);
 *  2. purpose outside the relationship catalogue or the profile's call purposes
 *     -> VOICE_PURPOSE_NOT_PERMITTED (enabling calling permits no new purpose);
 *  3. the distinct purpose capability is not granted for this school
 *     -> VOICE_CAPABILITY_NOT_GRANTED (deny by default, OWNER-GRANT-001);
 *  4. school not in the actor's scope, learner outside that school, or no
 *     current relationship for the exact purpose -> VOICE_RELATIONSHIP_NOT_CURRENT.
 * Only then is the number resolved, and it goes to the adapter, never to the
 * caller. Recording additionally needs `recordingAdmitted` on the profile and its
 * own capability; call admission and the call capability never imply either.
 *
 * The bound profile source and adapter are the disabled ones, so every request
 * refuses today. Nothing is persisted: no effect can happen. When a provider is
 * admitted, the integrator must add an intent-keyed call record and an
 * in-transaction audit row before the adapter call (see notes.md).
 */
@Injectable()
export class VoiceContactService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(VOICE_CHANNEL_PROFILE)
    private readonly profiles: VoiceChannelProfileSource,
    @Inject(VOICE_CAPABILITY_GRANTS)
    private readonly grants: VoiceCapabilityGrantSource,
    @Inject(VOICE_CALL_ADAPTER)
    private readonly adapter: VoiceCallAdapter,
  ) {}

  async requestCall(
    actor: VoiceContactActor,
    intent: VoiceCallIntent,
  ): Promise<{ providerCallId: string }> {
    const profile = await this.admittedProfile(actor.tenantId);
    if (!profile) throw voiceChannelDisabledError();
    const purpose = assertVoiceCallPurpose(intent.purpose, profile);
    await requireVoiceCapability(this.grants, {
      tenantId: actor.tenantId,
      organizationId: intent.organizationId,
      actorId: actor.actorId,
      capability: VOICE_CALL_CAPABILITY,
    });
    assertSchoolInActorScope(actor.organizationScope, intent.organizationId);
    const dialTarget = await resolveVoiceDialTarget(this.prisma, {
      tenantId: actor.tenantId,
      organizationId: intent.organizationId,
      learnerRef: intent.learnerRef,
      guardianRef: intent.guardianRef,
      purpose,
    });
    const placed = await this.adapter.placeCall({
      tenantId: actor.tenantId,
      organizationId: intent.organizationId,
      actorId: actor.actorId,
      intentId: intent.intentId,
      providerProfileId: profile.providerProfileId,
      purpose,
      dialTarget,
    });
    return { providerCallId: placed.providerCallId };
  }

  async requestRecording(
    actor: VoiceContactActor,
    intent: VoiceRecordingIntent,
  ): Promise<{ providerRecordingId: string }> {
    const profile = await this.admittedProfile(actor.tenantId);
    if (!profile) throw voiceChannelDisabledError();
    // A profile that admits calling but has no recording decision refuses here,
    // whatever call capability the actor holds.
    if (profile.recordingAdmitted !== true) throw voiceRecordingDisabledError();
    const purpose = assertVoiceCallPurpose(intent.purpose, profile);
    await requireVoiceCapability(this.grants, {
      tenantId: actor.tenantId,
      organizationId: intent.organizationId,
      actorId: actor.actorId,
      capability: VOICE_RECORD_CAPABILITY,
    });
    assertSchoolInActorScope(actor.organizationScope, intent.organizationId);
    // The relationship must still be current at recording time; the number is
    // resolved only to prove that and is not passed on.
    await resolveVoiceDialTarget(this.prisma, {
      tenantId: actor.tenantId,
      organizationId: intent.organizationId,
      learnerRef: intent.learnerRef,
      guardianRef: intent.guardianRef,
      purpose,
    });
    const started = await this.adapter.startRecording({
      tenantId: actor.tenantId,
      organizationId: intent.organizationId,
      actorId: actor.actorId,
      intentId: intent.intentId,
      providerProfileId: profile.providerProfileId,
      providerCallId: intent.providerCallId,
    });
    return { providerRecordingId: started.providerRecordingId };
  }

  /** A profile source failure is treated as "no profile" (fail closed). */
  private async admittedProfile(
    tenantId: string,
  ): Promise<VoiceChannelProfile | null> {
    try {
      const profile = await this.profiles.current(tenantId);
      return isAdmittedVoiceProfile(profile) ? profile : null;
    } catch {
      return null;
    }
  }
}
