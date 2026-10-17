import { Prisma } from '@prisma/client';

/**
 * Scalars available in the deployed activity_sessions schema.
 *
 * Keep this projection explicit: Prisma's implicit relation include selects
 * every scalar in schema.prisma, including lifecycle/attendance columns whose
 * W008 migration is not yet applied. The activity detail route must continue
 * to work before that owner-run migration without silently hiding any scalar
 * the deployed schema has always returned.
 */
export const APPLIED_ACTIVITY_SESSION_SELECT = {
  id: true,
  tenant_id: true,
  activity_id: true,
  session_type: true,
  session_date: true,
  session_time: true,
  duration_minutes: true,
  location: true,
  description: true,
  outcome: true,
  attendance_taken: true,
  created_at: true,
  updated_at: true,
} satisfies Prisma.activity_sessionsSelect;
