import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

const ALLOWED_SYNC_TABLES = [
  'attendance_records',
  'grades',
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
        return since
          ? this.prisma
              .$queryRaw`SELECT * FROM students WHERE tenant_id = ${tenantId}::uuid AND updated_at > ${since} LIMIT 100`
          : this.prisma
              .$queryRaw`SELECT * FROM students WHERE tenant_id = ${tenantId}::uuid LIMIT 100`;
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
        return since
          ? this.prisma
              .$queryRaw`SELECT * FROM staff WHERE tenant_id = ${tenantId}::uuid AND updated_at > ${since} LIMIT 100`
          : this.prisma
              .$queryRaw`SELECT * FROM staff WHERE tenant_id = ${tenantId}::uuid LIMIT 100`;
      default:
        return [];
    }
  }

  /**
   * Safe soft-delete using Prisma tagged template literals.
   */
  async softDeleteSafe(
    table: SyncableTable,
    id: string,
    tenantId: string,
  ): Promise<void> {
    switch (table) {
      case 'attendance_records':
        await this.prisma
          .$executeRaw`UPDATE attendance_records SET deleted_at = NOW() WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid`;
        break;
      case 'grades':
        await this.prisma
          .$executeRaw`UPDATE grades SET deleted_at = NOW() WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid`;
        break;
      case 'students':
        await this.prisma
          .$executeRaw`UPDATE students SET deleted_at = NOW() WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid`;
        break;
      case 'classes':
        await this.prisma
          .$executeRaw`UPDATE classes SET deleted_at = NOW() WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid`;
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
