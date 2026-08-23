import { ForbiddenException } from '@nestjs/common';
import { SyncableTable } from './sync-helper.service';
import { expandSyncRoles } from './sync-role-expansion.helper';
import { ATTENDANCE_WRITE_ROLES } from '../attendance/attendance-access';

/**
 * Per-table role authorization for the offline-sync UPSERT (push) path
 * (POST/PUT /sync/record/:table[/:id], both flowing through handleSyncPush →
 * SyncUpsertService.upsert).
 *
 * The sync controller's coarse @Roles(...SYNC_WRITE_ROLES) allowlist is NOT a
 * substitute for the per-table authorization the online REST CREATE handlers
 * enforce: a NURSE (or any sync-write role) must not be able to forge an
 * attendance record, and a SECURITY officer must not be able to forge a clinic
 * visit, through /sync just because the flat allowlist lets them push some
 * table. This map mirrors, per table, the EXACT @Roles set of the corresponding
 * online CREATE so the offline push can never write a record the online POST
 * would have rejected.
 *
 * Per-table rules (mirrored from the online CREATE controllers):
 *  - attendance_records → ADMIN | TEACHER            (POST /attendance/records)
 *  - clinic_visits      → ADMIN | NURSE | PRINCIPAL  (POST /clinic-visits — CLINIC_ROLES;
 *                         NURSE INCLUDED here, unlike the DELETE map)
 *  - security_rounds    → SECURITY | ADMIN | PRINCIPAL (POST /security-ops/rounds)
 *
 * grades is intentionally absent: its object-level authorization (privileged
 * roles bypass; a plain teacher only their assigned class/subject) is already
 * enforced inside upsertGrade via assertSyncGradeAuthorized, so a flat role
 * allowlist here would be redundant (and weaker).
 */
const UPSERT_ROLE_MAP: Partial<Record<SyncableTable, string[]>> = {
  attendance_records: ATTENDANCE_WRITE_ROLES,
  clinic_visits: ['admin', 'nurse', 'principal'],
  security_rounds: ['security', 'admin', 'principal'],
};

function hasAnyRole(roles: string[] | undefined, allowed: string[]): boolean {
  return (roles ?? []).some((r) => allowed.includes(r));
}

/**
 * Throw ForbiddenException unless the caller's roles intersect the online
 * CREATE @Roles set for this table. A no-op for tables not in the map (grades,
 * which self-authorizes; read-only tables, which never reach here). Applied
 * BEFORE dispatching to the runner on BOTH create and update.
 */
export function assertSyncUpsertAuthorized(
  table: SyncableTable,
  roles: string[] | undefined,
): void {
  const allowed = UPSERT_ROLE_MAP[table];
  // EXPANDED, like the route gate and like the online CREATE's @Roles set.
  // Matching the raw assigned set 403'd a class_teacher whose register the
  // online endpoint accepts — and offline that 403 dead-letters the push.
  if (allowed && !hasAnyRole(expandSyncRoles(roles), allowed)) {
    throw new ForbiddenException(`Your role may not push '${table}' records`);
  }
}

export { UPSERT_ROLE_MAP };
