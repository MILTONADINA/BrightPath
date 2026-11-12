/**
 * features/feature-09 FR-024 (BP-COMMS-CAPABILITY-001). The capability ids the
 * communication outbox operations require. A role label never grants one of these:
 * a capability-gated operation refuses until a grant source says otherwise, and no
 * grant source exists yet (OWNER-GRANT-001), so every grant check denies by default.
 */
export const COMMUNICATION_CAPABILITIES = [
  'communication.outbox.enqueue',
  'communication.outbox.read',
  'communication.moderation.view',
  'communication.moderation.triage',
  'communication.moderation.decide',
  'communication.moderation.appeal.resolve',
  'communication.moderation.restrict',
  'communication.moderation.restore',
  'communication.emergency.initiate',
  'communication.emergency.confirm',
  'communication.emergency.exception',
  'communication.emergency.escalate',
  'communication.emergency.cancel',
  'communication.emergency.close',
  'communication.voice.call',
  'communication.voice.record',
] as const;

export type CommunicationCapability =
  (typeof COMMUNICATION_CAPABILITIES)[number];
