import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { expandSyncRoles } from './sync-role-expansion.helper';
import { PrismaService } from '../prisma/prisma.service';
import { assertRowInTenant } from './sync-tenant-scope.helper';
import { assertAttendanceRecordMutable } from '../attendance/attendance-record-authz.helper';
import { SyncableTable } from './sync-helper.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  isHodDeptBound,
  assertHodOwnsSubject,
} from '../grades/hod-department-guard';
import { ATTENDANCE_WRITE_ROLES } from '../attendance/attendance-access';
import { GRADE_WRITE_ROLES } from '../grades/grades-access';
import { admitTenantLocalClient } from '../domain-persistence/tenant-archive-admission.helper';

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
 *  - grades             → admin|school_admin|principal|hod|owner|exam_officer,
 *                         or a plain teacher ONLY for grades they entered
 *                         (grades-ownership.service)
 *  - students           → ADMIN                     (students.controller @Delete)
 *  - classes            → ADMIN                     (classes.controller @Delete)
 *  - clinic_visits      → ADMIN | PRINCIPAL         (clinic-visits.controller @Delete;
 *                         NURSE may create but NOT delete)
 *  - security_rounds    → SECURITY | ADMIN | PRINCIPAL (no online DELETE exists;
 *                         mirrors the rounds create roles), and a plain SECURITY
 *                         officer may delete ONLY their own rounds (officer_id)
 *
 * Tenant scoping: every lookup is by (id, tenant_id) with tenant_id derived from
 * the JWT, so a foreign-tenant id resolves to no row → NotFoundException (never a
 * cross-tenant delete).
 */

// Roles that may delete ANY grade in the tenant. `hod` is NOT here (R76): a
// plain HOD is dept-bound to their department's subjects. A plain teacher is
// confined to grades they entered. Mirrors grades-ownership.service.
const PRIVILEGED_GRADE_ROLES = [
  'admin',
  'school_admin',
  'principal',
  'owner',
  'exam_officer',
];

// Per-table role allowlists mirroring each online REST DELETE handler. A table
// whose entry includes a role here is the SAME set @Roles guards that endpoint.
const DELETE_ROLE_MAP: Record<SyncableTable, readonly string[]> = {
  attendance_records: ATTENDANCE_WRITE_ROLES,
  grades: GRADE_WRITE_ROLES,
  students: ['admin'],
  classes: ['admin'],
  clinic_visits: ['admin', 'principal'],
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
    // (a) per-table role gate — the SAME allowlist as the online DELETE.
    if (!this.hasAnyRole(roles, DELETE_ROLE_MAP[table])) {
      throw new ForbiddenException(
        `Your role may not delete '${table}' records`,
      );
    }
    await admitTenantLocalClient(this.prisma, tenantId); // FR-011: archived => no replay
    // (b) tenant-scope + (c) per-record ownership per table.
    switch (table) {
      case 'grades':
        return this.assertGrade(id, tenantId, userId, roles);
      case 'security_rounds':
        return this.assertSecurityRound(id, tenantId, userId, roles);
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
      default:
        // students | classes | clinic_visits: the online DELETE enforces no
        // per-record ownership, only tenant scope.
        return assertRowInTenant(this.prisma, table, id, tenantId);
    }
  }

  /** grades: privileged roles bypass; a plain teacher only their own entries. */
  private async assertGrade(
    id: string,
    tenantId: string,
    userId: string | undefined,
    roles: string[] | undefined,
  ): Promise<void> {
    const grade = await this.prisma.grades.findFirst({
      where: { id, tenant_id: tenantId },
      select: {
        entered_by: true,
        subject_id: true,
        verified_at: true,
        deleted_at: true,
      },
    });
    if (!grade) throw new NotFoundException('Record not found');
    // A LIVE verified/published grade is LOCKED for EVERYONE — mirror the online
    // DELETE /grades/:id lock (grades-crud.remove → GRADE_LOCKED), so the sync
    // route can't soft-delete a published transcript entry the online path blocks.
    if (grade.verified_at && !grade.deleted_at) {
      throw new DomainException(
        ErrorCode.GRADE_LOCKED,
        `Grade ${id} is verified and cannot be deleted`,
        { gradeId: id },
      );
    }
    if (this.hasAnyRole(roles, PRIVILEGED_GRADE_ROLES)) return;
    // R76: a plain HOD may delete only their own department's subject grades.
    if (isHodDeptBound(roles) && userId) {
      await assertHodOwnsSubject(this.prisma, {
        userId,
        tenantId,
        subjectId: grade.subject_id,
        roles,
      });
      return;
    }
    if (userId && grade.entered_by !== userId) {
      throw new ForbiddenException('You can only delete grades you entered');
    }
  }

  /** security_rounds: ADMIN/PRINCIPAL any; a plain SECURITY only their own. */
  private async assertSecurityRound(
    id: string,
    tenantId: string,
    userId: string | undefined,
    roles: string[] | undefined,
  ): Promise<void> {
    const round = await this.prisma.security_rounds.findFirst({
      where: { id, tenant_id: tenantId },
      select: { officer_id: true },
    });
    if (!round) throw new NotFoundException('Record not found');
    if (this.hasAnyRole(roles, ['admin', 'principal'])) return;
    if (userId && round.officer_id !== userId) {
      throw new ForbiddenException('You can only delete your own rounds');
    }
  }
}
