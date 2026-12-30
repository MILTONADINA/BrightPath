import { ForbiddenException, Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { RoleCapability } from '../auth/role-grants/first-school-role.catalogue';
import {
  grantsAt,
  schoolCapabilityGrants,
  type SchoolCapabilityGrant,
} from '../auth/role-grants/school-capability-grants.helper';

/**
 * Feature 01 FR-002 (BP-ATTENDANCE-CAPTURE-001): "The platform MUST let the
 * assigned teacher deliberately assign one enabled attendance status to one
 * roster learner"; Write scope: "Attendance capture, bulk mark, draft, ...
 * are separate capabilities; none implies another; a role label or rank
 * (`teacher`, `hod`, `exam_officer`, `principal`) grants none".
 *
 * Every path that writes an attendance register or its marks therefore needs
 * a current BP-ATTENDANCE-CAPTURE-001 grant, read from the grant store by the
 * mechanism of the other first-school capabilities (schoolCapabilityGrants:
 * tenant, SCHOOL scope, ACTIVE, effective now, not revoked, an active leaf
 * school), in the school of the class (captureGrantsAt), before the class
 * narrowing of the direct routes (attendance-class-ownership.helper). As in
 * the configured attendance layer (resolveGrantedAttendanceCohort), a teacher
 * grant covers only a class the teacher is assigned to, so a privileged role
 * row no longer bypasses the assignment unless a non-teacher capture grant
 * covers the school (captureCoversSchool; none exists in the catalogue).
 *
 *   direct  POST /attendance/records, /attendance/entries,
 *           /attendance/entries/bulk, /attendance/sessions, PATCH and
 *           DELETE /attendance/records/:id (feature 01 line 304: the legacy
 *           routes "are not extended with these semantics", so the grant is
 *           put in front of them and nothing else changes: they are not a
 *           second, weaker door). POST /attendance/records/bulk stays
 *           refused for everyone by the bulk policy (BP-ATTENDANCE-BULK-001).
 *   sync    attendance_records.upsert / .delete on /sync/intents and each
 *           batch item (grant first, sync-operation-admission.helper), and
 *           per record on every sync path through the same class helpers
 *
 * The catalogue (first-school-role.catalogue.ts) gives this capability to the
 * `teacher` role only, so a principal, school administrator or any role label
 * without a teacher grant is refused. Grants are read when the write (or the
 * replayed intent) is processed, never when it was captured. The caller's id
 * is the non-impersonated principal (capturePrincipal on the direct routes;
 * the sync routes refuse impersonation before any read).
 */
export const ATTENDANCE_CAPTURE_CAPABILITY: RoleCapability =
  'BP-ATTENDANCE-CAPTURE-001';

/** The refusal of a caller with no capture grant: names no target. */
export const ATTENDANCE_CAPTURE_NOT_GRANTED =
  'The capability for this operation is not granted.';

const logger = new Logger('authz.grant.denied');

/**
 * The caller's current capture grants, or 403 before any target read: the
 * same answer for every class, register and id.
 */
export async function requireAttendanceCaptureGrants(
  db: Prisma.TransactionClient,
  actorId: string,
  tenantId: string,
): Promise<SchoolCapabilityGrant[]> {
  const grants = await schoolCapabilityGrants(db, {
    tenantId,
    principalId: actorId,
    capabilities: [ATTENDANCE_CAPTURE_CAPABILITY],
  });
  if (grants.length === 0) {
    logger.warn(`denied capability=${ATTENDANCE_CAPTURE_CAPABILITY}`);
    throw new ForbiddenException(ATTENDANCE_CAPTURE_NOT_GRANTED);
  }
  return grants;
}

/** The capture grants held in the class's school (never a sibling's). */
export function captureGrantsAt(
  grants: readonly SchoolCapabilityGrant[],
  organizationId: string,
): SchoolCapabilityGrant[] {
  return grantsAt(grants, organizationId);
}

/**
 * Whether the grants held in a school cover every class there (a non-teacher
 * grant, as resolveGrantedAttendanceCohort) rather than assigned classes only.
 */
export function captureCoversSchool(
  here: readonly SchoolCapabilityGrant[],
): boolean {
  return here.some((g) => g.role !== 'teacher');
}
