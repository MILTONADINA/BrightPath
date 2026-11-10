import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { softDeleteClassCascade } from '../classes/class-soft-delete.helper';
import { pullOfflineTable, pullOfflineTombstones } from './sync-pull.util';
import { softDeleteStudentCascade } from '../students/student-soft-delete.helper';
import { deleteUnapprovedAttendanceRecord } from './sync-attendance-record-delete.helper';
import {
  ActorOrganizationScope,
  resolveActorOrganizationScope,
} from '../common/organization-scope.helper';

const ALLOWED_SYNC_TABLES = [
  'attendance_records',
  'grades',
  'clinic_visits',
  'security_rounds',
  'students',
  'classes',
] as const;

export type SyncableTable = (typeof ALLOWED_SYNC_TABLES)[number];

export { ALLOWED_SYNC_TABLES };

@Injectable()
export class SyncHelperService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Safe, FULL-set offline-pack table pull (parameterized; no table-name
   * interpolation). Delegates to pullOfflineTable, which cursor-paginates the
   * whole roster — the prior fixed LIMIT 100 silently dropped every row past 100
   * from the device (the timestamp cursor can't resume a bare LIMIT).
   */
  async queryTableSafe(
    table: string,
    tenantId: string,
    since: Date | null,
    scope: ActorOrganizationScope,
  ): Promise<unknown[]> {
    return pullOfflineTable(this.prisma, table, tenantId, since, scope);
  }

  /**
   * FR-028: the school leaf the caller may pull, derived from its own role rows
   * (never from the request body). Fails closed to an empty school list.
   */
  async resolvePullScope(
    tenantId: string,
    userId: string,
  ): Promise<ActorOrganizationScope> {
    return resolveActorOrganizationScope(this.prisma, tenantId, userId);
  }

  /**
   * Incremental tombstone pull for a soft-deletable roster table (students,
   * staff, classes). Returns the ids tombstoned since `since` so the device can
   * evict rows the live pull no longer returns. [] for non-tombstoned tables.
   */
  async queryTombstonesSafe(
    table: string,
    tenantId: string,
    since: Date,
    scope: ActorOrganizationScope,
  ): Promise<string[]> {
    return pullOfflineTombstones(this.prisma, table, tenantId, since, scope);
  }

  /**
   * Safe delete of an offline-synced record using Prisma tagged template
   * literals (parameterized — no table-name interpolation).
   *
   * `grades`, `students` and `clinic_visits` carry a `deleted_at` column, so
   * those are soft-deleted (tombstoned). `classes` is soft-DEACTIVATED via its
   * `is_active` flag — it has no `deleted_at`, but `is_active` is its domain
   * soft-delete flag, so it mirrors the REST ClassesService.remove() (which
   * only flips is_active, never deletes the row — a hard DELETE would FK-500 on
   * attendance.class_id and cascade away child history). `attendance_records`
   * and `security_rounds` have NO soft-delete column at all, so a SET
   * deleted_at UPDATE there would error (or silently no-op) and the offline
   * delete would never take effect — they get a real tenant-scoped hard DELETE
   * so the row is actually removed.
   */
  async softDeleteSafe(
    table: SyncableTable,
    id: string,
    tenantId: string,
    actorUserId: string,
  ): Promise<void> {
    switch (table) {
      case 'grades':
        // verified_at IS NULL: a LIVE verified grade is immutable — an atomic
        // CAS (not a separate authz read) so a concurrent publish can't be raced
        // past into a silent tombstone (GRADE_LOCKED parity with grades-crud).
        await this.prisma
          .$executeRaw`UPDATE grades SET deleted_at = NOW() WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid AND verified_at IS NULL`;
        break;
      case 'students': {
        // Parity with the REST sibling StudentsCoreService.remove(): a bare
        // deleted_at UPDATE left the student's ACTIVE MEMBERSHIPS live forever
        // — enrolments stayed on rosters/attendance-eligible, an occupied
        // boarding bed could never be reallocated, transport assignments kept
        // inflating route rosters (those readers filter the membership rows,
        // not students.deleted_at). softDeleteStudentCascade is the canonical
        // cascade; financial and academic history is retained BY DESIGN.
        // Its students.update({ where: { id } }) is NOT tenant-scoped, so
        // verify ownership first — an unknown/foreign id stays a silent no-op,
        // exactly like the old 0-row tenant-scoped UPDATE.
        const owned = await this.prisma.students.findFirst({
          where: { id, tenant_id: tenantId },
          select: { id: true },
        });
        if (owned)
          await softDeleteStudentCascade(
            this.prisma,
            id,
            tenantId,
            actorUserId,
          );
        break;
      }
      case 'attendance_records':
        // Approved registers are official records: never hard-deleted offline.
        await deleteUnapprovedAttendanceRecord(this.prisma, id, tenantId);
        break;
      case 'clinic_visits':
        // BDB-5: medical record — soft delete (tenant-scoped), never hard
        // DELETE. The deleted_at column was added in migration 20260610184814,
        // so the native/offline delete path must tombstone like the REST one.
        await this.prisma
          .$executeRaw`UPDATE clinic_visits SET deleted_at = NOW() WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid AND deleted_at IS NULL`;
        break;
      case 'security_rounds':
        await this.prisma
          .$executeRaw`DELETE FROM security_rounds WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid`;
        break;
      case 'classes':
        // classes is soft-DEACTIVATED (is_active=false), never hard-deleted —
        // mirror the REST path ClassesService.remove(), which only flips
        // is_active. A hard DELETE here is strictly more destructive: it FK-500s
        // on attendance.class_id (onDelete:NoAction → the offline op retries
        // forever) and cascades away attendance_records / student_enrollments /
        // class_subjects / timetable_entries (via class_sections) the
        // soft-deactivate preserves. classes has no deleted_at; is_active IS its
        // domain soft-delete flag.
        // Use the SAME cascade the REST path uses. The comment above claimed
        // parity with ClassesService.remove(), but that method calls
        // softDeleteClassCascade, which also deactivates the class's sections —
        // reads filter class_sections.is_active, so flipping only the parent
        // left the "deleted" class still live through an orphaned active
        // section. An offline delete and an online delete must not leave the
        // tenant in two different states.
        {
          const owned = await this.prisma.classes.findFirst({
            where: { id, tenant_id: tenantId },
            select: { id: true },
          });
          if (owned) await softDeleteClassCascade(this.prisma, id, tenantId);
        }
        break;
    }
  }

  /**
   * Safe updated_at touch using Prisma tagged template literals.
   */
  async touchUpdatedAtSafe(
    table: SyncableTable,
    id: string,
    tenantId: string,
  ): Promise<void> {
    switch (table) {
      case 'attendance_records':
        await this.prisma
          .$executeRaw`UPDATE attendance_records SET updated_at = NOW() WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid`;
        break;
      case 'grades':
        await this.prisma
          .$executeRaw`UPDATE grades SET updated_at = NOW() WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid`;
        break;
      case 'clinic_visits':
        await this.prisma
          .$executeRaw`UPDATE clinic_visits SET updated_at = NOW() WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid`;
        break;
      case 'security_rounds':
        await this.prisma
          .$executeRaw`UPDATE security_rounds SET updated_at = NOW() WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid`;
        break;
      case 'students':
        await this.prisma
          .$executeRaw`UPDATE students SET updated_at = NOW() WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid`;
        break;
      case 'classes':
        await this.prisma
          .$executeRaw`UPDATE classes SET updated_at = NOW() WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid`;
        break;
    }
  }
}
