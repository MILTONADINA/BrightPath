import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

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
              .$queryRaw`SELECT * FROM students WHERE tenant_id = ${tenantId}::uuid AND deleted_at IS NULL AND updated_at > ${since} LIMIT 100`
          : this.prisma
              .$queryRaw`SELECT * FROM students WHERE tenant_id = ${tenantId}::uuid AND deleted_at IS NULL LIMIT 100`;
      case 'classes':
        return since
          ? this.prisma
              .$queryRaw`SELECT * FROM classes WHERE tenant_id = ${tenantId}::uuid AND updated_at > ${since} LIMIT 100`
          : this.prisma
              .$queryRaw`SELECT * FROM classes WHERE tenant_id = ${tenantId}::uuid LIMIT 100`;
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
              .$queryRaw`SELECT * FROM staff WHERE tenant_id = ${tenantId}::uuid AND deleted_at IS NULL AND updated_at > ${since} LIMIT 100`
          : this.prisma
              .$queryRaw`SELECT * FROM staff WHERE tenant_id = ${tenantId}::uuid AND deleted_at IS NULL LIMIT 100`;
      default:
        return [];
    }
  }

  /**
   * Safe delete of an offline-synced record using Prisma tagged template
   * literals (parameterized — no table-name interpolation).
   *
   * Only `grades` and `students` carry a `deleted_at` column, so those are
   * soft-deleted. `attendance_records` and `classes` have NO `deleted_at`, so
   * a SET deleted_at UPDATE there would error (or, worse, silently no-op) and
   * the offline delete would never take effect — instead they get a real
   * tenant-scoped hard DELETE so the row is actually removed.
   */
  async softDeleteSafe(
    table: SyncableTable,
    id: string,
    tenantId: string,
  ): Promise<void> {
    switch (table) {
      case 'grades':
        await this.prisma
          .$executeRaw`UPDATE grades SET deleted_at = NOW() WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid`;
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
        await this.prisma
          .$executeRaw`DELETE FROM classes WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid`;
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
