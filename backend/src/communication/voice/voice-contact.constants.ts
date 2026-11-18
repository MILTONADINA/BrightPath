/**
 * features/feature-09 FR-020 (BP-COMMS-VOICE-CONTACT-001) and FR-022.
 *
 * Voice contact (click-to-call) and call recording are two separate purpose
 * authorities. Neither is enabled: no voice provider profile is approved
 * (OWNER-PROVIDER-001) and no capability grant source is decided
 * (OWNER-GRANT-001), so every request is refused. Guardian-facing click-to-call
 * is P3 (LB-08); only this backend boundary exists.
 *
 * The capability ids below are additions to
 * backend/src/common/capabilities/communication.capabilities.ts, staged for the
 * integrator. They are declared here so this boundary compiles on its own.
 */
export const VOICE_CALL_CAPABILITY = 'communication.voice.call' as const;
export const VOICE_RECORD_CAPABILITY = 'communication.voice.record' as const;

export const VOICE_CAPABILITIES = [
  VOICE_CALL_CAPABILITY,
  VOICE_RECORD_CAPABILITY,
] as const;

export type VoiceCapability = (typeof VOICE_CAPABILITIES)[number];

/**
 * Working error labels. The integrator registers them in
 * backend/src/common/errors/error-codes.ts in DOMAIN.CATEGORY.SPECIFIC form
 * (see .git/p5-stage/g4-disclosure-voice/wiring.md); the HTTP status is fixed
 * by the exception each label is thrown with.
 */
export const VOICE_CHANNEL_DISABLED = 'VOICE_CHANNEL_DISABLED'; // 503
export const VOICE_RECORDING_DISABLED = 'VOICE_RECORDING_DISABLED'; // 503
export const VOICE_PURPOSE_NOT_PERMITTED = 'VOICE_PURPOSE_NOT_PERMITTED'; // 403
export const VOICE_CAPABILITY_NOT_GRANTED = 'VOICE_CAPABILITY_NOT_GRANTED'; // 403
/**
 * One code for "learner outside the actor's school", "no current relationship
 * for this exact purpose" and "guardian has no dialable number", so a refusal
 * never tells the caller which of those facts is true.
 */
export const VOICE_RELATIONSHIP_NOT_CURRENT = 'VOICE_RELATIONSHIP_NOT_CURRENT'; // 403
