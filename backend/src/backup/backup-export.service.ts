import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { BackupExportResult } from './backup.service';

// Heavy table-by-table export extracted from BackupService for Q-10.
// Owns the per-tenant last-backup-time cache too, so BackupService's
// getStatus reads it via getLastBackup() instead of holding the Map
// itself. Cleaner separation: BackupService becomes a thin facade
// over export + restore.

@Injectable()
export class BackupExportService {
  private readonly logger = new Logger(BackupExportService.name);

  /** Track last backup time per tenant in memory. */
  private readonly lastBackupTimes = new Map<string, Date>();

  constructor(private readonly prisma: PrismaService) {}

  getLastBackup(tenantId: string): Date | undefined {
    return this.lastBackupTimes.get(tenantId);
  }

  async exportData(tenantId: string): Promise<BackupExportResult> {
    this.logger.log(`Starting data export for tenant ${tenantId}`);

    const tables: Record<string, unknown[]> = {};
    let totalRecords = 0;
    const maxPerTable = 10000;

    tables.students = await this.prisma.students.findMany({
      where: { tenant_id: tenantId },
      take: maxPerTable,
    });
    totalRecords += tables.students.length;

    tables.staff = await this.prisma.staff.findMany({
      where: { tenant_id: tenantId },
      take: maxPerTable,
    });
    totalRecords += tables.staff.length;

    tables.departments = await this.prisma.departments.findMany({
      where: { tenant_id: tenantId },
      take: maxPerTable,
    });
    totalRecords += tables.departments.length;

    tables.class_sections = await this.prisma.class_sections.findMany({
      where: { tenant_id: tenantId },
      take: maxPerTable,
    });
    totalRecords += tables.class_sections.length;

    tables.subjects = await this.prisma.subjects.findMany({
      where: { tenant_id: tenantId },
      take: maxPerTable,
    });
    totalRecords += tables.subjects.length;

    tables.grades = await this.prisma.grades.findMany({
      where: { deleted_at: null, tenant_id: tenantId },
      take: maxPerTable,
    });
    totalRecords += tables.grades.length;

    tables.assessments = await this.prisma.assessments.findMany({
      where: { tenant_id: tenantId },
      take: maxPerTable,
    });
    totalRecords += tables.assessments.length;

    tables.invoices = await this.prisma.invoices.findMany({
      where: { tenant_id: tenantId },
      take: maxPerTable,
    });
    totalRecords += tables.invoices.length;

    tables.payments = await this.prisma.payments.findMany({
      where: { tenant_id: tenantId },
      take: maxPerTable,
    });
    totalRecords += tables.payments.length;

    tables.attendance = await this.prisma.attendance.findMany({
      where: { tenant_id: tenantId },
      take: maxPerTable,
    });
    totalRecords += tables.attendance.length;

    tables.timetables = await this.prisma.timetables.findMany({
      where: { tenant_id: tenantId },
      take: maxPerTable,
    });
    totalRecords += tables.timetables.length;

    tables.timetable_entries = await this.prisma.timetable_entries.findMany({
      where: { tenant_id: tenantId },
      take: maxPerTable,
    });
    totalRecords += tables.timetable_entries.length;

    tables.terms = await this.prisma.terms.findMany({
      where: { tenant_id: tenantId },
      take: maxPerTable,
    });
    totalRecords += tables.terms.length;

    tables.academic_years = await this.prisma.academic_years.findMany({
      where: { tenant_id: tenantId },
      take: maxPerTable,
    });
    totalRecords += tables.academic_years.length;

    const exportedAt = new Date();
    this.lastBackupTimes.set(tenantId, exportedAt);

    this.logger.log(
      `Export complete for tenant ${tenantId}: ${totalRecords} records across ${Object.keys(tables).length} tables`,
    );

    return {
      exportedAt: exportedAt.toISOString(),
      tenantId,
      tables,
      metadata: {
        version: '1.0.0',
        tableCount: Object.keys(tables).length,
        totalRecords,
      },
    };
  }
}
