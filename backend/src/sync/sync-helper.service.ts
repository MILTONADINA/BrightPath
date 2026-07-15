import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

// HIGH-PII (offline parity): the offline-pack PULL must mirror the ONLINE LIST
// projection — NOT SELECT *. SELECT * leaked national_id / date_of_birth /
// guardian_* (students) and salary / bank_* / national_id / tax_pin / nssf /
// nhif / address / emergency_* (staff) to every device. These column lists are
// the broadest SAFE set the online list endpoints expose, so the offline
// roster still renders while PII stays on the access-controlled detail path.
//
// The identifiers are static, code-controlled literals (no user input), so
// Prisma.raw is safe here; tenant_id / since stay parameterized below.

// Mirrors STUDENTS_LIST_SELECT (students-list-select.ts): identity scalars the
// portal Students list renders, plus the sync-protocol columns the device needs
// (tenant_id scope + updated_at cursor). Deliberately OMITS date_of_birth /
// national_id / nationality / guardian_* / notes / special_needs.
const STUDENTS_SYNC_COLUMNS = Prisma.raw(
  'id, organization_id, admission_number, first_name, last_name, ' +
    'current_status, updated_at',
);

// Mirrors STAFF_IDENTITY_SELECT (timetable/staff-identity-select.ts): the staff
// identity fields a roster/timetable cell renders, plus department (the online
// list filters/renders it — non-PII) and the sync-protocol columns. Deliberately
// OMITS salary / bank_* / national_id / tax_pin / nssf_number / nhif_number /
// date_of_birth / address / emergency_* / phone*.
const STAFF_SYNC_COLUMNS = Prisma.raw(
  'id, organization_id, user_id, staff_number, designation, ' +
    'department, updated_at',
);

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
   * Safe table query using Prisma tagged template literals (parameterized).
   * Each table maps to its own query — no string interpolation of table names.
   */
  async queryTableSafe(
    table: string,
    tenantId: string,
    since: Date | null,
  ): Promise<unknown[]> {
    switch (table) {
      case 'students':
        // Soft-delete filter: never pull tombstoned students down to a device
        // (a soft-delete bumps updated_at, so the `since` path would otherwise
        // re-pull the just-deleted row and render it as live). students carries
        // deleted_at; classes/subjects below do not, so they omit the predicate.
        return since
          ? this.prisma
              .$queryRaw`SELECT ${STUDENTS_SYNC_COLUMNS} FROM students WHERE tenant_id = ${tenantId}::uuid AND deleted_at IS NULL AND updated_at > ${since} LIMIT 100`
          : this.prisma
              .$queryRaw`SELECT ${STUDENTS_SYNC_COLUMNS} FROM students WHERE tenant_id = ${tenantId}::uuid AND deleted_at IS NULL LIMIT 100`;
      case 'classes':
        // classes uses is_active=false as its soft-delete tombstone (see
        // softDeleteSafe + ClassesService.remove); without this filter a
        // deactivated class syncs down to every offline device as live.
        return since
          ? this.prisma
              .$queryRaw`SELECT * FROM classes WHERE tenant_id = ${tenantId}::uuid AND is_active = true AND updated_at > ${since} LIMIT 100`
          : this.prisma
              .$queryRaw`SELECT * FROM classes WHERE tenant_id = ${tenantId}::uuid AND is_active = true LIMIT 100`;
      case 'subjects':
        return since
          ? this.prisma
              .$queryRaw`SELECT * FROM subjects WHERE tenant_id = ${tenantId}::uuid AND updated_at > ${since} LIMIT 100`
          : this.prisma
              .$queryRaw`SELECT * FROM subjects WHERE tenant_id = ${tenantId}::uuid LIMIT 100`;
      case 'staff':
        // Soft-delete filter (same rationale as students): staff carries
        // deleted_at, so a tombstoned staff row must not sync down as live.
        return since
          ? this.prisma
              .$queryRaw`SELECT ${STAFF_SYNC_COLUMNS} FROM staff WHERE tenant_id = ${tenantId}::uuid AND deleted_at IS NULL AND updated_at > ${since} LIMIT 100`
          : this.prisma
              .$queryRaw`SELECT ${STAFF_SYNC_COLUMNS} FROM staff WHERE tenant_id = ${tenantId}::uuid AND deleted_at IS NULL LIMIT 100`;
      default:
        return [];
    }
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
  ): Promise<void> {
    switch (table) {
      case 'grades':
        // verified_at IS NULL: a LIVE verified grade is immutable — an atomic
        // CAS (not a separate authz read) so a concurrent publish can't be raced
        // past into a silent tombstone (GRADE_LOCKED parity with grades-crud).
        await this.prisma
          .$executeRaw`UPDATE grades SET deleted_at = NOW() WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid AND verified_at IS NULL`;
        break;
      case 'students':
        await this.prisma
          .$executeRaw`UPDATE students SET deleted_at = NOW() WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid`;
        break;
      case 'attendance_records':
        await this.prisma
          .$executeRaw`DELETE FROM attendance_records WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid`;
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
        await this.prisma
          .$executeRaw`UPDATE classes SET is_active = false, updated_at = NOW() WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid`;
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
