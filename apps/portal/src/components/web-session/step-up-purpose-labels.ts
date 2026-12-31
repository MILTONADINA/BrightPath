import type { BffElevationPurpose } from '@/lib/web-session/bff-elevation';

/** The action each step-up purpose authorizes, as the step-up dialog states it (Feature 42 FR-009). */
export const STEP_UP_PURPOSE_LABELS: Record<BffElevationPurpose, string> = {
  ROLE_GRANT: "Change a person's role or access",
  FACTOR_CHANGE: 'Replace an authenticator',
  TENANT_LIFECYCLE: 'Change the school account status',
  SCHOOL_DUTY: 'Confirm it is you to continue',
  PLATFORM_ROLE_GRANT: 'Grant or remove platform access',
  PLATFORM_TENANT_LIFECYCLE: 'Create, change or retire a school account',
  PLATFORM_RELEASE_CONTROL: 'Approve one release-control operation',
};
