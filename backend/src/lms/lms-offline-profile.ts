import {
  FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
  type LmsOfflineProfile,
} from '../common/graph-lms-offline-experience-policy-helper';

/**
 * Injection token for the active LMS offline profile projection. Production
 * binds the release-1 profile, which admits no operation; it is a code-level
 * profile value, never an environment switch (ADR-007 is the only authority).
 */
export const LMS_OFFLINE_PROFILE = Symbol('LMS_OFFLINE_PROFILE');

export const lmsOfflineProfileProvider = {
  provide: LMS_OFFLINE_PROFILE,
  useValue: FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE satisfies LmsOfflineProfile,
};
