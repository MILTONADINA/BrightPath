/**
 * Feature 48 event-operation capabilities as the portal sees them.
 *
 * Each action is gated by its OWN capability; none implies another, and no
 * role label, attendance or consent creates one (spec Data Ownership:
 * "Event operations"). Grants are deny-by-default (OWNER-GRANT-001 undecided).
 *
 * TODO(OQ-48-PORTAL-CAPABILITIES): the backend publishes no read of the
 * caller's effective alumni event capabilities, and the spec defines none.
 * Until one is approved the portal resolves the empty set, so every action
 * stays absent. The server remains the authority either way: a held UI
 * capability is only a presentation hint and every mutation is re-checked.
 */
export const ALUMNI_EVENT_OPS_CAPABILITIES = [
  'alumni.event.publish',
  'alumni.event.operate',
  'alumni.event.attendance',
  'alumni.event.media.publish',
  'alumni.event.thanks.author',
  'alumni.event.thanks.dispatch',
] as const;

export type AlumniEventOpsCapability = (typeof ALUMNI_EVENT_OPS_CAPABILITIES)[number];

export type AlumniEventOpsCapabilitySet = ReadonlySet<AlumniEventOpsCapability>;

const NONE: AlumniEventOpsCapabilitySet = new Set<AlumniEventOpsCapability>();

/** Deny-by-default resolver; see TODO(OQ-48-PORTAL-CAPABILITIES). */
export function useAlumniEventOpsCapabilities(): AlumniEventOpsCapabilitySet {
  return NONE;
}

/** Operation keys used to remember a RELEASE.OPERATION.DISABLED answer for this session. */
export type AlumniEventOpsOperation =
  | 'publish'
  | 'dispatchInvitations'
  | 'checkIn'
  | 'correctCheckIn'
  | 'attendanceDecision'
  | 'mediaDraft'
  | 'mediaPublish'
  | 'feedback'
  | 'thanksCompose'
  | 'thanksDispatch';
