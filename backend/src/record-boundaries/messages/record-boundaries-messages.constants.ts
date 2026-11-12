/**
 * Constants of the feature 31 message audience boundary (FR-025..FR-029,
 * US-31.6; BLUEPRINT 10.7 and 17.7).
 */

/** Migration that creates message_audience_snapshots / message_recipient_operations. */
export const MESSAGE_AUDIENCE_MIGRATION = '20261112071509_31_record_boundary_records';

/** Only the in-app channel exists in this boundary; no provider is wired. */
export const MESSAGE_AUDIENCE_CHANNEL = 'in_app' as const;

/**
 * Provisional ceiling on one materialized audience (guardians of one class).
 * A larger audience refuses with MESSAGE_AUDIENCE_SIZE_EXCEEDED instead of being
 * truncated. Not a spec number: recorded as an open question for LB-34.
 */
export const MESSAGE_AUDIENCE_MAX_RECIPIENTS = 1000;

/** At most this many accepted attachment objects per message. */
export const MESSAGE_AUDIENCE_MAX_ATTACHMENTS = 5;

/** Dispatch claims this many recipient operations per batch. */
export const MESSAGE_DISPATCH_BATCH = 100;

/** A claim not finished within this window can be re-claimed by a resume. */
export const MESSAGE_DISPATCH_LEASE_MS = 60_000;

/** Bound on dispatch batches in one call (MAX_RECIPIENTS / BATCH, rounded up). */
export const MESSAGE_DISPATCH_MAX_ROUNDS = Math.ceil(
  MESSAGE_AUDIENCE_MAX_RECIPIENTS / MESSAGE_DISPATCH_BATCH,
);

/** Server-derived purposes; a caller never supplies one. */
export const MESSAGE_PURPOSE = {
  CLASS: 'class_guardian_notice',
  DIRECT: 'learner_relationship',
} as const;

/** Server-derived authorization basis recorded per recipient. */
export const MESSAGE_BASIS = {
  CLASS_GUARDIAN: 'guardian_of_enrolled_learner',
  DIRECT_RELATIONSHIP: 'school_relationship',
} as const;

export type MessageAudienceKind = 'class' | 'direct' | 'group';

/** Reasons a derived candidate is excluded from the committed audience. */
export type MessageExclusionReason =
  | 'no_account'
  | 'no_parent_role_in_school'
  | 'cross_school_learner';

/** Audit actions (atomic with the transition they record). */
export const MESSAGE_AUDIT = {
  ACCEPT: 'record_boundary.message.accepted',
  DISPATCH: 'record_boundary.message.dispatched',
  RESOURCE: 'message_audience_snapshot',
} as const;
