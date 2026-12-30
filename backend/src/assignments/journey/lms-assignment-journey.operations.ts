/**
 * FR-015 (BP-BLUEPRINT-0654-001, BP-BLUEPRINT-0656-001): the journey is online-only. These
 * declarations are the one place that states the boundary so a test can prove it.
 */
export const LMS_JOURNEY_OPERATION = {
  PUBLISH: 'LMS_ASSIGNMENT_PUBLISH',
  SUBMIT_ATTEMPT: 'LMS_ASSIGNMENT_SUBMIT_ATTEMPT',
  RECORD_RESULT: 'LMS_ASSIGNMENT_RECORD_RESULT',
  GRANT_EXTENSION: 'LMS_ASSIGNMENT_GRANT_EXTENSION',
  REVIEW_LATENESS: 'LMS_ASSIGNMENT_REVIEW_LATENESS',
  READ_RECEIPT: 'LMS_ASSIGNMENT_READ_RECEIPT',
  READ_LATENESS: 'LMS_ASSIGNMENT_READ_LATENESS',
} as const;

export type LmsJourneyOperation =
  (typeof LMS_JOURNEY_OPERATION)[keyof typeof LMS_JOURNEY_OPERATION];

/** Release profiles that admit the journey. FIRST_SCHOOL_PORTAL_V1 is staff-only and not listed. */
export const LMS_JOURNEY_ENABLED_PROFILES: readonly string[] = [];

/** Online-only boundary: no queued write, no replayed write, no cached private file URL. */
export const LMS_JOURNEY_TRANSPORT = {
  onlineOnly: true,
  queueableWrites: false,
  offlineDraft: false,
  cachePrivateFileUrls: false,
  cacheControl: 'no-store',
} as const;

/** True only when a profile names the journey; the default and every unknown profile is false. */
export function isJourneyOperationEnabled(
  profile: string | undefined,
  _operation: LmsJourneyOperation,
): boolean {
  return (
    profile !== undefined && LMS_JOURNEY_ENABLED_PROFILES.includes(profile)
  );
}

/** Header every journey response carries so no intermediary stores a private file URL. */
export const LMS_JOURNEY_NO_STORE_HEADERS: Readonly<Record<string, string>> = {
  'Cache-Control': LMS_JOURNEY_TRANSPORT.cacheControl,
};
