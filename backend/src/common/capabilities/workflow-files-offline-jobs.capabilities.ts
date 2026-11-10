import { APP_ROLES } from '../../auth/app-roles';

/**
 * Feature 95 capability catalogue (BPB-WORKFLOW-FILES-OFFLINE-JOBS).
 *
 * O-95-3 (DECIDED): feature 95 adds tenant + leaf-school predicates, the rate
 * limit and redaction now, and consumes capability ids from feature 30 when
 * they exist. Until then each capability is resolved through
 * `resolveActorCapabilityOrganizationScope`, which filters the caller's role
 * ROWS (not labels) per capability and collapses the schools they grant; the
 * role sets below are the CURRENT-STATE grants carried over unchanged from the
 * existing @Roles decorators, never widened. OWNER-GRANT-001 is undecided, so
 * a capability with no listed bridge grant is denied (deny-by-default).
 */
export const JOBS_CAPABILITIES = {
  QUEUE_STATUS_READ: 'jobs.queue_status.read',
  REPORT_RESULT_READ: 'jobs.report_result.read',
  SCHEDULE_READ: 'jobs.schedule.read',
  SCHEDULE_VERSION_CREATE: 'jobs.schedule.version.create',
  SCHEDULE_DISABLE: 'jobs.schedule.disable',
} as const;

export type JobsCapability =
  (typeof JOBS_CAPABILITIES)[keyof typeof JOBS_CAPABILITIES];

/** Current-state bridge grants (role rows that independently carry each capability). */
export const JOBS_CAPABILITY_ROLE_BRIDGE: Readonly<
  Record<JobsCapability, readonly string[]>
> = {
  [JOBS_CAPABILITIES.QUEUE_STATUS_READ]: [
    APP_ROLES.ADMIN,
    APP_ROLES.OWNER,
    APP_ROLES.PLATFORM_ADMIN,
  ],
  [JOBS_CAPABILITIES.REPORT_RESULT_READ]: [
    APP_ROLES.TEACHER,
    APP_ROLES.ADMIN,
    APP_ROLES.SCHOOL_ADMIN,
    APP_ROLES.PRINCIPAL,
    APP_ROLES.DEPUTY_ACADEMICS,
    APP_ROLES.DIRECTOR_OF_STUDIES,
  ],
  // Control plane: platform operator only; no school-content capability.
  [JOBS_CAPABILITIES.SCHEDULE_READ]: [APP_ROLES.PLATFORM_ADMIN],
  [JOBS_CAPABILITIES.SCHEDULE_VERSION_CREATE]: [APP_ROLES.PLATFORM_ADMIN],
  [JOBS_CAPABILITIES.SCHEDULE_DISABLE]: [APP_ROLES.PLATFORM_ADMIN],
};

export function rolesForJobsCapability(
  capability: JobsCapability,
): readonly string[] {
  return JOBS_CAPABILITY_ROLE_BRIDGE[capability] ?? [];
}
