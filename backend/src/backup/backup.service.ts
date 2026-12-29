import { Inject, Injectable, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { requireTenantId } from '../common/require-tenant-id';
import { BackupRestoreService } from './backup-restore.service';
import { BackupExportService } from './backup-export.service';
import { describeRestoreNotUndone } from './backup-restore-hardening.helper';
import { RESTORE_COLUMN_ALLOWLIST } from './backup-restore-allowlist';
import type { ProviderEffectLookup } from './backup-effect-reconciliation.helper';
import {
  PROVIDER_EFFECT_LOOKUP,
  reconcileRestoredEffects,
  UnconfiguredProviderEffectLookup,
} from './backup-restore-reconcile.helper';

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
    /**
     * R7-23: false when a table hit the absolute per-table safety cap and the
     * export therefore omits rows. Optional for backward compatibility with
     * older artifacts; a complete backup sets `true`, a truncated one sets
     * `false` so a restore never silently loses data. Absent ⇒ treated as
     * complete (legacy).
     */
    complete?: boolean;
  };
}

@Injectable()
export class BackupService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly restoreService: BackupRestoreService,
    private readonly exportSvc: BackupExportService,
    @Optional()
    @Inject(PROVIDER_EFFECT_LOOKUP)
    private readonly effectLookup: ProviderEffectLookup = new UnconfiguredProviderEffectLookup(),
  ) {}

  /**
   * Get backup status for a tenant — last backup time and estimated size.
   */
  async getStatus(tenantId: string): Promise<BackupStatus> {
    requireTenantId(tenantId);
    const tables = this.getExportableTables();

    const [studentCount, staffCount, invoiceCount, gradeCount] =
      await Promise.all([
        this.prisma.students.count({ where: { tenant_id: tenantId } }),
        this.prisma.staff.count({ where: { tenant_id: tenantId } }),
        this.prisma.invoices.count({ where: { tenant_id: tenantId } }),
        this.prisma.grades.count({
          where: { deleted_at: null, tenant_id: tenantId },
        }),
      ]);

    const totalRecords = studentCount + staffCount + invoiceCount + gradeCount;
    const estimatedBytes = totalRecords * 1024;
    const estimatedSize = this.formatBytes(estimatedBytes);

    const lastBackup = this.exportSvc.getLastBackup(tenantId);

    return {
      lastBackupAt: lastBackup?.toISOString() ?? null,
      estimatedSize,
      tablesIncluded: tables,
      tenantId,
    };
  }

  async exportData(tenantId: string) {
    requireTenantId(tenantId);
    return this.exportSvc.exportData(tenantId);
  }

  /** Delegate restore to BackupRestoreService */
  async restoreData(tenantId: string, backup: BackupExportResult) {
    requireTenantId(tenantId);
    const result = await this.restoreService.restoreData(tenantId, backup);
    // Feature 81 FR-001 / US-81.1: the restore has committed; reconcile every
    // effect committed after the snapshot instant by its original idempotency
    // identity. Matched or INDETERMINATE, never re-issued.
    const reconciliation = await reconcileRestoredEffects(
      this.prisma,
      this.effectLookup,
      tenantId,
      backup.exportedAt,
    );
    // Feature 81 FR-003: state the committed effects this restore did not
    // and could not undo (structural classes and table names only).
    return {
      ...result,
      notUndone: describeRestoreNotUndone(
        Object.keys(RESTORE_COLUMN_ALLOWLIST),
        this.getExportableTables(),
      ),
      reconciliation,
    };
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
