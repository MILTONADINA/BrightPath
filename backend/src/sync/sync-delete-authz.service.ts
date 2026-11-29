import { ForbiddenException, Injectable } from '@nestjs/common';
import { expandSyncRoles } from './sync-role-expansion.helper';
import { PrismaService } from '../prisma/prisma.service';
import { assertRowInTenant } from './sync-tenant-scope.helper';
import { assertAttendanceRecordMutable } from '../attendance/attendance-record-authz.helper';
import { SyncableTable } from './sync-helper.service';
import { refuseGradeDelete } from '../grades/grades-write-authority.helper';
import { ATTENDANCE_WRITE_ROLES } from '../attendance/attendance-access';
import { GRADE_WRITE_ROLES } from '../grades/grades-access';
import { admitTenantLocalClient } from '../domain-persistence/tenant-archive-admission.helper';
import { refuseSecurityRoundRewrite } from './sync-security-round.runner';
import {
  assertSyncClassDeletable,
  assertSyncStudentDeletable,
} from './sync-record-delete-scope.helper';

/**
 * Object-level authorization for the offline-sync DELETE path
 * (DELETE /sync/record/:table/:id).
 *
 * The sync controller's coarse @Roles(...SYNC_WRITE_ROLES) allowlist is NOT a
 * substitute for the per-table authorization the online REST DELETE handlers
 * enforce: a TEACHER (an allowed sync-write role) must not be able to delete a
 * class, a student, or a clinic visit through /sync just because the flat
 * allowlist lets them push grades/attendance. This service mirrors, per table,
 * the EXACT role gate (and per-record ownership) of the corresponding REST
 * DELETE so the offline path can never perform a delete the online path would
 * have rejected.
 *
 * Per-table rules (mirrored from the online controllers):
 *  - attendance_records → canonical online attendance writers
 *  - grades             → refused for everyone, as DELETE /grades/:id
 *                         (refuseGradeDelete: no capability is named)
 *  - students           → ADMIN, and a live student in the caller's schools
 *                         (students-lifecycle.controller @Delete +
 *                         StudentSchoolScopeGuard: assertSyncStudentDeletable)
 *  - classes            → ADMIN (narrower than the route's CLASSES_WRITE_ROLES),
 *                         and a class in the caller's schools
 *                         (assertClassInOrganizationScope: assertSyncClassDeletable)
 *  - security_rounds    → refused for everyone: no online DELETE exists
 *                         (refuseSecurityRoundRewrite)
 *
 * Tenant scoping: every lookup is by (id, tenant_id) with tenant_id derived from
 * the JWT, so a foreign-tenant id resolves to no row → NotFoundException (never a
 * cross-tenant delete).
 */

// Per-table role allowlists mirroring each online REST DELETE handler. A table
// whose entry includes a role here is the SAME set @Roles guards that endpoint.
export const DELETE_ROLE_MAP: Record<SyncableTable, readonly string[]> = {
  attendance_records: ATTENDANCE_WRITE_ROLES,
  grades: GRADE_WRITE_ROLES,
  students: ['admin'],
  classes: ['admin'],
  security_rounds: ['security', 'admin', 'principal'],
};

@Injectable()
export class SyncDeleteAuthzService {
  constructor(private readonly prisma: PrismaService) {}

  private hasAnyRole(
    roles: string[] | undefined,
    allowed: readonly string[],
  ): boolean {
    // Same expansion as the upsert gate and the route gate: request.userRoles
    // is the ASSIGNED set, while the online DELETE's @Roles is evaluated after
    // ROLE_IMPLICATIONS are applied.
    return expandSyncRoles(roles).some((r) => allowed.includes(r));
  }

  /**
   * Throw unless the caller may delete this record through the sync path. Loads
   * the row tenant-scoped (foreign-tenant id → NotFoundException), then applies
   * the per-table role gate and, where the REST path enforces it, per-record
   * ownership. Returns silently when the op is authorized.
   */
  async assertCanDelete(
    table: SyncableTable,
    id: string,
    tenantId: string,
    userId: string | undefined,
    roles: string[] | undefined,
  ): Promise<void> {
    // grades: DELETE /grades/:id is refused for everyone (feature 01 names no
    // capability for erasing a grade), so the sync delete is too, before any
    // read: no role label and no grant admits it (refuseGradeDelete).
    if (table === 'grades') return refuseGradeDelete();
    // security_rounds: no direct route deletes a patrol round (feature 33
    // FR-012: "a replay never overwrites a later correction"), so the sync
    // delete is refused for everyone before any read.
    if (table === 'security_rounds') throw refuseSecurityRoundRewrite();
    // (a) per-table role gate — the SAME allowlist as the online DELETE.
    if (!this.hasAnyRole(roles, DELETE_ROLE_MAP[table])) {
      throw new ForbiddenException(
        `Your role may not delete '${table}' records`,
      );
    }
    await admitTenantLocalClient(this.prisma, tenantId); // FR-011: archived => no replay
    // (b) tenant-scope + (c) per-record ownership per table.
    switch (table) {
      case 'attendance_records':
        // The comment that used to sit below claimed the online DELETE has no
        // per-record ownership. It does: attendance-records.service.ts
        // removeRecord() calls this same helper, which ends in
        // assertCanMarkClass ("You can only mark attendance for a class you are
        // assigned to"). The sync UPSERT path already mirrors it
        // (sync-upsert.runners.ts). Only this DELETE branch fell through to a
        // tenant-only check — so any teacher could hard-delete another class's
        // register, cascading attendance_entries away with it. There is no
        // deleted_at on either table, and the ids are trivially enumerable via
        // GET /attendance/records, which lists tenant-wide with no class filter.
        return assertAttendanceRecordMutable(
          this.prisma,
          id,
          tenantId,
          userId,
          roles,
        );
      case 'students':
        // DELETE /students/:id: a live student in the caller's schools
        // (StudentSchoolScopeGuard), not merely in the tenant.
        return assertSyncStudentDeletable(
          this.prisma,
          id,
          tenantId,
          userId,
          DELETE_ROLE_MAP.students,
        );
      case 'classes':
        // DELETE /classes/:id: a class in the caller's schools
        // (assertClassInOrganizationScope), not merely in the tenant.
        return assertSyncClassDeletable(
          this.prisma,
          id,
          tenantId,
          userId,
          DELETE_ROLE_MAP.classes,
        );
      default:
        // clinic_visits (never admitted by the sync DTOs): tenant scope only.
        return assertRowInTenant(this.prisma, table, id, tenantId);
    }
  }
}
