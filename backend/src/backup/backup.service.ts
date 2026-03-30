import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface BackupStatus {
  lastBackupAt: string | null;
  estimatedSize: string;
  tablesIncluded: string[];
  tenantId: string;
}

export interface BackupExportResult {
  exportedAt: string;
  tenantId: string;
  tables: Record<string, unknown[]>;
  metadata: {
    version: string;
    tableCount: number;
    totalRecords: number;
  };
}

@Injectable()
export class BackupService {
  private readonly logger = new Logger(BackupService.name);

  // Track last backup time per tenant in memory (production would use DB)
  private lastBackupTimes = new Map<string, Date>();

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Get backup status for a tenant — last backup time and estimated size.
   */
  async getStatus(tenantId: string): Promise<BackupStatus> {
    const tables = this.getExportableTables();

    // Estimate size by counting records across key tables
    const [studentCount, staffCount, invoiceCount, gradeCount] = await Promise.all([
      this.prisma.students.count({ where: { tenant_id: tenantId } }),
      this.prisma.staff.count({ where: { tenant_id: tenantId } }),
      this.prisma.invoices.count({ where: { tenant_id: tenantId } }),
      this.prisma.grades.count({ where: { tenant_id: tenantId } }),
    ]);

    const totalRecords = studentCount + staffCount + invoiceCount + gradeCount;
    // Rough estimate: ~1KB per record average
    const estimatedBytes = totalRecords * 1024;
    const estimatedSize = this.formatBytes(estimatedBytes);

    const lastBackup = this.lastBackupTimes.get(tenantId);

    return {
      lastBackupAt: lastBackup?.toISOString() ?? null,
      estimatedSize,
      tablesIncluded: tables,
      tenantId,
    };
  }

  /**
   * Export all tenant data as JSON.
   * Each table is exported as an array of records, scoped by tenant_id.
   */
  async exportData(tenantId: string): Promise<BackupExportResult> {
    this.logger.log(`Starting data export for tenant ${tenantId}`);

    const tables: Record<string, unknown[]> = {};
    let totalRecords = 0;

    // Export each table scoped by tenant_id, with bounded limits
    const maxPerTable = 10000;

    // Students
    tables.students = await this.prisma.students.findMany({
      where: { tenant_id: tenantId },
      take: maxPerTable,
    });
    totalRecords += tables.students.length;

    // Staff
    tables.staff = await this.prisma.staff.findMany({
      where: { tenant_id: tenantId },
      take: maxPerTable,
    });
    totalRecords += tables.staff.length;

    // Departments
    tables.departments = await this.prisma.departments.findMany({
      where: { tenant_id: tenantId },
      take: maxPerTable,
    });
    totalRecords += tables.departments.length;

    // Class sections
    tables.class_sections = await this.prisma.class_sections.findMany({
      where: { tenant_id: tenantId },
      take: maxPerTable,
    });
    totalRecords += tables.class_sections.length;

    // Subjects
    tables.subjects = await this.prisma.subjects.findMany({
      where: { tenant_id: tenantId },
      take: maxPerTable,
    });
    totalRecords += tables.subjects.length;

    // Grades
    tables.grades = await this.prisma.grades.findMany({
      where: { tenant_id: tenantId },
      take: maxPerTable,
    });
    totalRecords += tables.grades.length;

    // Assessments
    tables.assessments = await this.prisma.assessments.findMany({
      where: { tenant_id: tenantId },
      take: maxPerTable,
    });
    totalRecords += tables.assessments.length;

    // Invoices
    tables.invoices = await this.prisma.invoices.findMany({
      where: { tenant_id: tenantId },
      take: maxPerTable,
    });
    totalRecords += tables.invoices.length;

    // Payments
    tables.payments = await this.prisma.payments.findMany({
      where: { tenant_id: tenantId },
      take: maxPerTable,
    });
    totalRecords += tables.payments.length;

    // Attendance sessions
    tables.attendance = await this.prisma.attendance.findMany({
      where: { tenant_id: tenantId },
      take: maxPerTable,
    });
    totalRecords += tables.attendance.length;

    // Timetables
    tables.timetables = await this.prisma.timetables.findMany({
      where: { tenant_id: tenantId },
      take: maxPerTable,
    });
    totalRecords += tables.timetables.length;

    // Timetable entries
    tables.timetable_entries = await this.prisma.timetable_entries.findMany({
      where: { tenant_id: tenantId },
      take: maxPerTable,
    });
    totalRecords += tables.timetable_entries.length;

    // Terms
    tables.terms = await this.prisma.terms.findMany({
      where: { tenant_id: tenantId },
      take: maxPerTable,
    });
    totalRecords += tables.terms.length;

    // Academic years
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

  /**
   * Validate and restore tenant data from a JSON backup.
   * This is a destructive operation — it replaces existing data.
   */
  async restoreData(
    tenantId: string,
    backup: BackupExportResult,
  ): Promise<{ success: boolean; restoredTables: string[]; totalRecords: number }> {
    // Validate backup format
    if (!backup.metadata || !backup.tables) {
      throw new BadRequestException('Invalid backup format: missing metadata or tables');
    }

    if (!backup.metadata.version) {
      throw new BadRequestException('Invalid backup format: missing version');
    }

    // Validate that the backup belongs to this tenant (or allow admin override)
    if (backup.tenantId && backup.tenantId !== tenantId) {
      throw new BadRequestException(
        'Backup tenant ID does not match the current tenant. Cross-tenant restore is not allowed.',
      );
    }

    this.logger.warn(
      `Starting data restore for tenant ${tenantId} from backup dated ${backup.exportedAt}`,
    );

    const restoredTables: string[] = [];
    let totalRecords = 0;

    // Restore each table in a transaction
    await this.prisma.$transaction(async (tx) => {
      // Restore in dependency order — parent tables first

      if (backup.tables.departments && Array.isArray(backup.tables.departments)) {
        await tx.departments.deleteMany({ where: { tenant_id: tenantId } });
        for (const record of backup.tables.departments) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Dynamic backup restore: JSON structure varies by model, validated by Prisma on insert
          await tx.departments.create({ data: { ...(record as Record<string, unknown>), tenant_id: tenantId } as any });
        }
        restoredTables.push('departments');
        totalRecords += backup.tables.departments.length;
      }

      if (backup.tables.academic_years && Array.isArray(backup.tables.academic_years)) {
        await tx.academic_years.deleteMany({ where: { tenant_id: tenantId } });
        for (const record of backup.tables.academic_years) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Dynamic backup restore: JSON structure varies by model, validated by Prisma on insert
          await tx.academic_years.create({ data: { ...(record as Record<string, unknown>), tenant_id: tenantId } as any });
        }
        restoredTables.push('academic_years');
        totalRecords += backup.tables.academic_years.length;
      }

      if (backup.tables.terms && Array.isArray(backup.tables.terms)) {
        await tx.terms.deleteMany({ where: { tenant_id: tenantId } });
        for (const record of backup.tables.terms) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Dynamic backup restore: JSON structure varies by model, validated by Prisma on insert
          await tx.terms.create({ data: { ...(record as Record<string, unknown>), tenant_id: tenantId } as any });
        }
        restoredTables.push('terms');
        totalRecords += backup.tables.terms.length;
      }

      if (backup.tables.subjects && Array.isArray(backup.tables.subjects)) {
        await tx.subjects.deleteMany({ where: { tenant_id: tenantId } });
        for (const record of backup.tables.subjects) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Dynamic backup restore: JSON structure varies by model, validated by Prisma on insert
          await tx.subjects.create({ data: { ...(record as Record<string, unknown>), tenant_id: tenantId } as any });
        }
        restoredTables.push('subjects');
        totalRecords += backup.tables.subjects.length;
      }
    });

    this.logger.log(
      `Restore complete for tenant ${tenantId}: ${totalRecords} records across ${restoredTables.length} tables`,
    );

    return { success: true, restoredTables, totalRecords };
  }

  private getExportableTables(): string[] {
    return [
      'students',
      'staff',
      'departments',
      'class_sections',
      'subjects',
      'grades',
      'assessments',
      'invoices',
      'payments',
      'attendance',
      'timetables',
      'timetable_entries',
      'terms',
      'academic_years',
    ];
  }

  private formatBytes(bytes: number): string {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
  }
}
