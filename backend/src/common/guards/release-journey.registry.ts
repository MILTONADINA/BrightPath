/**
 * Feature 40 FR-004 (BP-UX-ATTENDANCE-RESEARCH-001).
 * Owner decision 2026-11-17 names the portal attendance journey.
 * FIRST_SCHOOL_PORTAL_V1 stays online-only: the row is not an offline
 * descriptor and names no queue, custody or replay contract.
 */
export const JOURNEY_ATTENDANCE_001 = 'JOURNEY-ATTENDANCE-001';

const FIRST_SCHOOL_PORTAL_V1 = 'FIRST_SCHOOL_PORTAL_V1';

export interface ReleaseJourneyProfile {
  readonly id: string;
  readonly profile: typeof FIRST_SCHOOL_PORTAL_V1;
  readonly onlineOnly: true;
  readonly offlineEnabled: false;
}

export const ATTENDANCE_RELEASE_JOURNEY: ReleaseJourneyProfile = Object.freeze({
  id: JOURNEY_ATTENDANCE_001,
  profile: FIRST_SCHOOL_PORTAL_V1,
  onlineOnly: true,
  offlineEnabled: false,
});

const NAMED_RELEASE_JOURNEYS: Readonly<Record<string, ReleaseJourneyProfile>> =
  {
    [JOURNEY_ATTENDANCE_001]: ATTENDANCE_RELEASE_JOURNEY,
  };

export interface ReleaseJourneyAdmission {
  readonly admitted: boolean;
  readonly onlineOnly: true;
  readonly offlineEnabled: false;
  readonly profile: string | null;
}

/** Anything other than the named attendance journey is denied. */
export function releaseJourneyAdmission(
  journeyId: string,
): ReleaseJourneyAdmission {
  const named = NAMED_RELEASE_JOURNEYS[journeyId];
  if (!named) {
    return {
      admitted: false,
      onlineOnly: true,
      offlineEnabled: false,
      profile: null,
    };
  }
  return {
    admitted: true,
    onlineOnly: named.onlineOnly,
    offlineEnabled: named.offlineEnabled,
    profile: named.profile,
  };
}
