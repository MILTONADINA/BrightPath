/**
 * features/feature-09 FR-024 (BP-COMMS-CAPABILITY-001). The capability ids the
 * communication operations require (send, block, report, preference, outbox,
 * moderation, emergency, voice). A role label never grants one of these:
 * a capability-gated operation refuses until a grant source says otherwise, and no
 * grant source exists yet (OWNER-GRANT-001), so every grant check denies by default.
 */
export const COMMUNICATION_CAPABILITIES = [
  // FR-024: participant acts. Each one also needs the current relationship,
  // resource and purpose check its service already makes; neither half suffices.
  'communication.message.send',
  'communication.block',
  'communication.report',
  'communication.preference.set',
  // FR-024: the legacy dispatch routes behind CommSendPermissionGuard (broadcasts,
  // announcements, SMS, email, extended messages, HOD announcements). kind 'send'
  // requires communication.message.send; kind 'broadcast' requires this one. The
  // communication_role_permissions matrix may only narrow a granted send.
  'communication.broadcast.send',
  'communication.outbox.enqueue',
  'communication.outbox.read',
  // FR-023 (BP-COMMS-PROVIDER-CHANNEL-001): accepting one conversation dispatch for a
  // school. Holding communication.message.send does not confer it.
  'communication.dispatch',
  // FR-004: reading held safeguarding/dispute evidence is its own grant; a
  // moderator, referrer or hold placer without it cannot read the snapshot.
  'communication.evidence.read',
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
