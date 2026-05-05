import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { BackupRestoreService } from './backup-restore.service';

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

  /** Track last backup time per tenant in memory (production would use DB) */
  private lastBackupTimes = new Map<string, Date>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly restoreService: BackupRestoreService,
  ) {}

  /**
   * Get backup status for a tenant — last backup time and estimated size.
   */
  async getStatus(tenantId: string): Promise<BackupStatus> {
    const tables = this.getExportableTables();

    const [studentCount, staffCount, invoiceCount, gradeCount] =
      await Promise.all([
        this.prisma.students.count({ where: { tenant_id: tenantId } }),
        this.prisma.staff.count({ where: { tenant_id: tenantId } }),
        this.prisma.invoices.count({ where: { tenant_id: tenantId } }),
        this.prisma.grades.count({ where: { tenant_id: tenantId } }),
      ]);

    const totalRecords = studentCount + staffCount + invoiceCount + gradeCount;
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
   */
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
      where: { tenant_id: tenantId },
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

  /** Delegate restore to BackupRestoreService */
  restoreData(tenantId: string, backup: BackupExportResult) {
    return this.restoreService.restoreData(tenantId, backup);
  }

  getExportableTables(): string[] {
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

  formatBytes(bytes: number): string {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
  }
}
