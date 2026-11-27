/**
 * BPB-ALUMNI-JOBS-COMMUNITY capability vocabulary (features/feature-47).
 *
 * Capabilities, not role labels, create authority (spec "Data Ownership &
 * Isolation": `ADMIN`/`PRINCIPAL` labels create no authority). The grant
 * catalogue is undecided (OWNER-GRANT-001), so every grant answers DENY until
 * an approved grant source is bound through `AlumniJobsCommunityPorts`.
 *
 * Feature flags are server-evaluated from the signed release profile; off
 * means absent (spec "Rollout, Migration & Feature Flags"). No profile admits
 * them in FIRST_SCHOOL_PORTAL_V1, so the unconfigured flag source answers off.
 */

export const ALUMNI_JOBS_COMMUNITY_CAPABILITIES = [
  'alumni.job.post',
  'alumni.job.moderate',
  'alumni.newsletter.compose',
  'alumni.newsletter.approve',
  'alumni.comms.emergency',
  'alumni.community.link',
] as const;

export type AlumniJobsCommunityCapability =
  (typeof ALUMNI_JOBS_COMMUNITY_CAPABILITIES)[number];

export const ALUMNI_JOBS_COMMUNITY_FLAGS = [
  'alumni.jobs.enabled',
  'alumni.comms.enabled',
  'alumni.community.enabled',
] as const;

export type AlumniJobsCommunityFlag =
  (typeof ALUMNI_JOBS_COMMUNITY_FLAGS)[number];

/** Closed purpose enum (spec Key Entities: CommunicationPurpose). */
export const ALUMNI_COMMUNICATION_PURPOSES = [
  'NEWSLETTER',
  'EVENT_REMINDER',
  'EMERGENCY',
  'FUNDRAISING',
] as const;

export type AlumniCommunicationPurpose =
  (typeof ALUMNI_COMMUNICATION_PURPOSES)[number];

/** Channels named by BLUEPRINT 24.7; none is approved (O-09-1). */
export const ALUMNI_COMMUNICATION_CHANNELS = [
  'EMAIL',
  'SMS',
  'WHATSAPP',
] as const;

export type AlumniCommunicationChannel =
  (typeof ALUMNI_COMMUNICATION_CHANNELS)[number];

/** Paid channels need a cost-owner approval before any provider call. */
export const ALUMNI_PAID_CHANNELS: readonly AlumniCommunicationChannel[] = [
  'SMS',
  'WHATSAPP',
];

/** Newsletter content is only approved institutional, event and achievement material. */
export const ALUMNI_NEWSLETTER_CONTENT_KINDS = [
  'INSTITUTION_UPDATE',
  'EVENT',
  'ACHIEVEMENT',
] as const;

export type AlumniNewsletterContentKind =
  (typeof ALUMNI_NEWSLETTER_CONTENT_KINDS)[number];

/** Frequency periods for a purpose consent cap. */
export const ALUMNI_FREQUENCY_PERIODS = ['WEEK', 'MONTH', 'QUARTER'] as const;

export type AlumniFrequencyPeriod = (typeof ALUMNI_FREQUENCY_PERIODS)[number];

/** Deny-by-default grant answer used while OWNER-GRANT-001 is undecided. */
export function denyAllCapabilities(): boolean {
  return false;
}
