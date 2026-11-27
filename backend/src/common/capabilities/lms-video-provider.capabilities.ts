/**
 * Feature 72 (BPB-LMS-VIDEO-PROVIDER) operation vocabulary and grants.
 *
 * The ids below are proposed working ids; the ADR-007 catalogue assigns the
 * final `catalogue_operation_id` values (none exists today).
 *
 * Grants are DENY-BY-DEFAULT. OWNER-GRANT-001 (which role holds which
 * capability at the first school) is undecided, so no role is granted any
 * operation here. A role label never creates authority (CLAUDE.md rule 10).
 *
 * The signed release profile (ADR-007) is the only authority that lists a
 * video operation. FIRST_SCHOOL_PORTAL_V1 lists none (OWNER-PROVIDER-001: no
 * video provider in release 1), so `LMS_VIDEO_RELEASE_PROFILE_LISTED` is empty
 * and every schedule, join and record operation stays disabled whatever the
 * evidence rows say.
 */
import type { VideoOperation } from '../graph-lms-video-provider-policy-helper';

export const LMS_VIDEO_PROVIDER_OPERATIONS = {
  PROFILE_READ: 'lms-video-provider.profile.read',
  LESSON_SCHEDULE: 'lms-video-provider.lesson.schedule',
  LESSON_LIST: 'lms-video-provider.lesson.list',
  LESSON_JOIN: 'lms-video-provider.lesson.join',
  PARTICIPATION_READ: 'lms-video-provider.participation.read',
  RECORDING_START: 'lms-video-provider.recording.start',
  RECORDING_STOP: 'lms-video-provider.recording.stop',
  RECORDING_EMERGENCY_STOP: 'lms-video-provider.recording.emergency_stop',
  RECORDING_CONSENT: 'lms-video-provider.recording.consent',
  RECORDING_WITHDRAW: 'lms-video-provider.recording.withdraw',
  RECORDING_PUBLISH: 'lms-video-provider.recording.publish',
} as const;

export type LmsVideoProviderOperation =
  (typeof LMS_VIDEO_PROVIDER_OPERATIONS)[keyof typeof LMS_VIDEO_PROVIDER_OPERATIONS];

const OPS = LMS_VIDEO_PROVIDER_OPERATIONS;

/**
 * Role grants per operation. Every list is empty until OWNER-GRANT-001 is
 * decided; an empty list denies the operation for every caller.
 */
export const LMS_VIDEO_PROVIDER_GRANTS: Readonly<
  Record<LmsVideoProviderOperation, readonly string[]>
> = Object.freeze({
  [OPS.PROFILE_READ]: [],
  [OPS.LESSON_SCHEDULE]: [],
  [OPS.LESSON_LIST]: [],
  [OPS.LESSON_JOIN]: [],
  [OPS.PARTICIPATION_READ]: [],
  [OPS.RECORDING_START]: [],
  [OPS.RECORDING_STOP]: [],
  [OPS.RECORDING_EMERGENCY_STOP]: [],
  [OPS.RECORDING_CONSENT]: [],
  [OPS.RECORDING_WITHDRAW]: [],
  [OPS.RECORDING_PUBLISH]: [],
});

/**
 * The provider-backed video operation each capability depends on (FR-001).
 * `null`: the capability reads the partition or the profile view and needs no
 * provider operation to be enabled (it still needs its own grant).
 */
export const LMS_VIDEO_PROVIDER_DEPENDS_ON: Readonly<
  Record<LmsVideoProviderOperation, VideoOperation | null>
> = Object.freeze({
  [OPS.PROFILE_READ]: null,
  [OPS.LESSON_SCHEDULE]: 'schedule',
  [OPS.LESSON_LIST]: null,
  [OPS.LESSON_JOIN]: 'join',
  [OPS.PARTICIPATION_READ]: null,
  [OPS.RECORDING_START]: 'record',
  [OPS.RECORDING_STOP]: 'record',
  [OPS.RECORDING_EMERGENCY_STOP]: 'record',
  [OPS.RECORDING_CONSENT]: 'record',
  [OPS.RECORDING_WITHDRAW]: 'record',
  [OPS.RECORDING_PUBLISH]: 'record',
});

/**
 * Projection of the admitted signed release profile: the video operations it
 * lists. FIRST_SCHOOL_PORTAL_V1 lists none. Changing this set is a signed
 * release act (ADR-007), never a code or database toggle.
 */
export const LMS_VIDEO_RELEASE_PROFILE_LISTED: ReadonlySet<VideoOperation> =
  new Set<VideoOperation>();

/** True only when the signed release profile lists the video operation. */
export function isVideoOperationListedByReleaseProfile(
  operation: VideoOperation,
): boolean {
  return LMS_VIDEO_RELEASE_PROFILE_LISTED.has(operation);
}

/** True when one of the caller's school-scoped roles is granted the operation. */
export function isLmsVideoProviderGranted(
  operation: LmsVideoProviderOperation,
  roles: readonly string[],
): boolean {
  const granted = LMS_VIDEO_PROVIDER_GRANTS[operation] ?? [];
  return roles.some((role) => granted.includes(role));
}
