/**
 * Alumni event model capability vocabulary (FEATURE-46, BPB-ALUMNI-EVENT-MODEL).
 *
 * Capability ids only. Who holds them is decided by a grant source, never by a
 * role label: the `ADMIN`/`PRINCIPAL` labels of the legacy alumni-events
 * controller create no authority (spec: Data Ownership & Isolation). The grant
 * source is undecided (OWNER-GRANT-001), so until one exists every
 * capability-gated alumni event operation refuses (deny by default).
 */
export const ALUMNI_EVENT_CAPABILITIES = [
  'alumni.event.create',
  'alumni.event.update',
  'alumni.event.publish',
  'alumni.event.read',
  'alumni.event.reserve',
  'alumni.event.operate',
  'alumni.event.attendance',
  'alumni.event.policy.manage',
  'alumni.event.accommodation.record',
  'alumni.event.accommodation.basis.read',
  'alumni.event.fee.read',
] as const;

export type AlumniEventCapability = (typeof ALUMNI_EVENT_CAPABILITIES)[number];
