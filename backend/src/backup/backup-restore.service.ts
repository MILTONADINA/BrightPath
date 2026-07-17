import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { BackupExportResult } from './backup.service';
import { buildRestoreRow } from './backup-restore-allowlist';
import { assertRestoreFksInTenant } from './backup-restore-fk-guard';

/**
 * BackupRestoreService — restore logic split from BackupService.
 */
@Injectable()
export class BackupRestoreService {
  private readonly logger = new Logger(BackupRestoreService.name);

  /**
   * Tables this service can actually restore. Any table present in a backup
   * but NOT listed here is data we would silently drop — restore must fail
   * loudly rather than report success on partial data loss.
   */
  private static readonly RESTORABLE_TABLES = new Set([
    'departments',
    'academic_years',
    'terms',
    'subjects',
  ]);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Validate and restore tenant data from a JSON backup.
   * This is a destructive operation — it replaces existing data.
   */
  async restoreData(
    tenantId: string,
    backup: BackupExportResult,
  ): Promise<{
    success: boolean;
    restoredTables: string[];
    totalRecords: number;
  }> {
    if (!backup.metadata || !backup.tables) {
      throw new BadRequestException(
        'Invalid backup format: missing metadata or tables',
      );
    }

    if (!backup.metadata.version) {
      throw new BadRequestException('Invalid backup format: missing version');
    }

    if (backup.tenantId && backup.tenantId !== tenantId) {
      throw new BadRequestException(
        'Backup tenant ID does not match the current tenant. Cross-tenant restore is not allowed.',
      );
    }

    this.logger.warn(
      `Starting data restore for tenant ${tenantId} from backup dated ${backup.exportedAt}`,
    );

    // FAIL LOUDLY on partial restore. If the backup carries non-empty tables we
    // cannot restore, refuse rather than report success on silent data loss —
    // a tenant restoring after data loss must not be told all is well while
    // students/grades/payments/attendance/invoices/timetables are dropped.
    const unhandled = Object.entries(backup.tables)
      .filter(
        ([name, rows]) =>
          Array.isArray(rows) &&
          rows.length > 0 &&
          !BackupRestoreService.RESTORABLE_TABLES.has(name),
      )
      .map(([name]) => name);

    if (unhandled.length > 0) {
      this.logger.error(
        `Restore aborted for tenant ${tenantId}: ${unhandled.length} table(s) cannot be restored — ${unhandled.join(', ')}`,
      );
      throw new BadRequestException(
        `Restore is not supported for: ${unhandled.join(', ')}. ` +
          'Restoring would silently drop these tables, so the operation was ' +
          'aborted to prevent data loss. No changes were made.',
      );
    }

    // Data-loss guard: the restore deletes-then-recreates academic_years/terms/
    // subjects, whose child FKs (grades, invoices, student_enrollments,
    // fee_structures) are onDelete: Cascade — so restoring over a tenant with
    // live transactional data would SILENTLY cascade-wipe it. Refuse loudly.
    const [grades, invoices, enrollments, feeStructures] = await Promise.all([
      this.prisma.grades.count({ where: { tenant_id: tenantId } }),
      this.prisma.invoices.count({ where: { tenant_id: tenantId } }),
      this.prisma.student_enrollments.count({ where: { tenant_id: tenantId } }),
      this.prisma.fee_structures.count({ where: { tenant_id: tenantId } }),
    ]);
    if (grades + invoices + enrollments + feeStructures > 0) {
      throw new BadRequestException(
        `Restore aborted: this tenant has live transactional data ` +
          `(${grades} grades, ${invoices} invoices, ${enrollments} enrollments, ` +
          `${feeStructures} fee structures) that replacing academic years/terms/` +
          `subjects would cascade-delete. Restore is only supported on a tenant ` +
          `with no such data. No changes were made.`,
      );
    }

    const restoredTables: string[] = [];
    let totalRecords = 0;

    await this.prisma.$transaction(async (tx) => {
      if (
        backup.tables.departments &&
        Array.isArray(backup.tables.departments)
      ) {
        const departmentRows = (
          backup.tables.departments as Record<string, unknown>[]
        ).map(
          (r) =>
            buildRestoreRow(
              'departments',
              r,
              tenantId,
            ) as Prisma.departmentsCreateManyInput,
        );
        await assertRestoreFksInTenant(
          tx as never,
          'departments',
          departmentRows,
          tenantId,
        );
        await tx.departments.deleteMany({ where: { tenant_id: tenantId } });
        await tx.departments.createMany({ data: departmentRows });
        restoredTables.push('departments');
        totalRecords += backup.tables.departments.length;
      }

      if (
        backup.tables.academic_years &&
        Array.isArray(backup.tables.academic_years)
      ) {
        await tx.academic_years.deleteMany({ where: { tenant_id: tenantId } });
        await tx.academic_years.createMany({
          data: (backup.tables.academic_years as Record<string, unknown>[]).map(
            (r) =>
              buildRestoreRow(
                'academic_years',
                r,
                tenantId,
              ) as Prisma.academic_yearsCreateManyInput,
          ),
        });
        restoredTables.push('academic_years');
        totalRecords += backup.tables.academic_years.length;
      }

      if (backup.tables.terms && Array.isArray(backup.tables.terms)) {
        const termRows = (backup.tables.terms as Record<string, unknown>[]).map(
          (r) =>
            buildRestoreRow(
              'terms',
              r,
              tenantId,
            ) as Prisma.termsCreateManyInput,
        );
        await assertRestoreFksInTenant(
          tx as never,
          'terms',
          termRows,
          tenantId,
        );
        await tx.terms.deleteMany({ where: { tenant_id: tenantId } });
        await tx.terms.createMany({ data: termRows });
        restoredTables.push('terms');
        totalRecords += backup.tables.terms.length;
      }

      if (backup.tables.subjects && Array.isArray(backup.tables.subjects)) {
        await tx.subjects.deleteMany({ where: { tenant_id: tenantId } });
        await tx.subjects.createMany({
          data: (backup.tables.subjects as Record<string, unknown>[]).map(
            (r) =>
              buildRestoreRow(
                'subjects',
                r,
                tenantId,
              ) as Prisma.subjectsCreateManyInput,
          ),
        });
        restoredTables.push('subjects');
        totalRecords += backup.tables.subjects.length;
      }
    });

    this.logger.log(
      `Restore complete for tenant ${tenantId}: ${totalRecords} records across ${restoredTables.length} tables`,
    );

    return { success: true, restoredTables, totalRecords };
  }
}
