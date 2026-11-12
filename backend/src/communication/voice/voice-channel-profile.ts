import type { RecipientLinkPurpose } from '../dto/comm-recipient-link.dto';

/**
 * features/feature-09 FR-020 / FR-022 and BLUEPRINT.md 10.4. A voice operation
 * is admitted only by a current, approved provider profile. Installing an SDK,
 * holding credentials or naming a provider does not create one: the profile is
 * the single admission source, and the default binding is "no profile".
 *
 * The profile shape carries only what this boundary decides on. The full
 * BLUEPRINT 10.4 provider profile (country/purpose, sender identity, price and
 * budget, residency, kill switch, runbook) is owned by the release profile
 * (ADR-007) and is not modelled here.
 */
export const VOICE_CHANNEL_PROFILE = Symbol('VOICE_CHANNEL_PROFILE');

export interface VoiceChannelProfile {
  /** Approved provider profile id; a profile without one admits nothing. */
  providerProfileId: string;
  /**
   * Relationship purposes for which click-to-call is admitted. Each must be an
   * existing recipient-relationship purpose: a profile cannot invent a purpose.
   */
  callPurposes: readonly RecipientLinkPurpose[];
  /**
   * Recording needs its own legal/provider decision (BLUEPRINT 10.4). It is a
   * separate flag, never derived from call admission.
   */
  recordingAdmitted: boolean;
}

/** Source of the active voice profile. Null means the channel is disabled. */
export interface VoiceChannelProfileSource {
  current(tenantId: string): Promise<VoiceChannelProfile | null>;
}

/** The only binding until an owner approves a voice provider profile. */
export class DisabledVoiceChannelProfileSource
  implements VoiceChannelProfileSource
{
  current(): Promise<VoiceChannelProfile | null> {
    return Promise.resolve(null);
  }
}

/** True only for a profile that names an approved provider. */
export function isAdmittedVoiceProfile(
  profile: VoiceChannelProfile | null | undefined,
): profile is VoiceChannelProfile {
  return (
    !!profile &&
    typeof profile.providerProfileId === 'string' &&
    profile.providerProfileId.trim().length > 0
  );
}
