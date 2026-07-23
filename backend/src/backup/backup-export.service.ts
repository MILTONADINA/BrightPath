import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { BackupExportResult } from './backup.service';

// Heavy table-by-table export extracted from BackupService for Q-10.
// Owns the per-tenant last-backup-time cache too, so BackupService's
// getStatus reads it via getLastBackup() instead of holding the Map
// itself. Cleaner separation: BackupService becomes a thin facade
// over export + restore.

/** A Prisma delegate that supports the cursor-paginated read we need. */
interface FindManyDelegate {
  findMany(args: {
    where: Record<string, unknown>;
    take: number;
    orderBy: { id: 'asc' };
    cursor?: { id: string };
    skip?: number;
  }): Promise<Array<{ id: string }>>;
}

/** Rows accumulated for one table plus whether the read was truncated. */
interface TableExport {
  rows: Array<{ id: string }>;
  truncated: boolean;
}

@Injectable()
export class BackupExportService {
  private readonly logger = new Logger(BackupExportService.name);

  /**
   * Page size for the cursor sweep. Instance field (not a const) so tests can
   * drive the multi-page and truncation branches without millions of rows.
   */
  protected pageSize = 1000;

  /**
   * Absolute per-table safety cap. R7-23: the old code hard-capped every table
   * at 10k rows and still reported success — silently dropping data. We now
   * cursor-paginate ALL rows; this cap exists only as a runaway guard. If it is
   * ever hit the export is flagged `complete: false` and the last-backup stamp
   * is NOT advanced, so a truncated artifact never masquerades as a healthy
   * backup.
   */
  protected maxRowsPerTable = 1_000_000;

  /** Track last backup time per tenant in memory. */
  private readonly lastBackupTimes = new Map<string, Date>();

  constructor(private readonly prisma: PrismaService) {}

  getLastBackup(tenantId: string): Date | undefined {
    return this.lastBackupTimes.get(tenantId);
  }

  /**
   * Cursor-paginates a single table for one tenant, reading EVERY row (not a
   * truncated first page). Stops only at the absolute safety cap, in which case
   * `truncated` is set so the caller can refuse to record a partial backup as
   * complete.
   */
  private async exportTable(
    delegate: FindManyDelegate,
    where: Record<string, unknown>,
  ): Promise<TableExport> {
    const rows: Array<{ id: string }> = [];
    let cursor: string | undefined;

    for (;;) {
      const page = await delegate.findMany({
        // R76: KEYSET pagination (id > cursor), not Prisma `cursor`/`skip:1`. A
        // hard-deleted boundary row makes a `cursor` reference vanish → Prisma
        // returns [] → the export silently truncates yet is recorded complete
        // (and the last-backup stamp advances). `id > cursor` is deletion-immune.
        where: cursor ? { ...where, id: { gt: cursor } } : where,
        take: this.pageSize,
        orderBy: { id: 'asc' },
      });
      rows.push(...page);

      if (rows.length > this.maxRowsPerTable) {
        // Trim back to the cap and flag truncation — never silently drop.
        rows.length = this.maxRowsPerTable;
        return { rows, truncated: true };
      }
      if (page.length < this.pageSize) {
        return { rows, truncated: false };
      }
      cursor = page[page.length - 1].id;
    }
  }

  async exportData(tenantId: string): Promise<BackupExportResult> {
    this.logger.log(`Starting data export for tenant ${tenantId}`);

    const p = this.prisma;
    const byTenant = { tenant_id: tenantId };
    // (name, delegate, where) tuples — read in declaration order. Every table
    // is cursor-paginated in full; grades additionally excludes soft-deletes.
    const specs: Array<[string, FindManyDelegate, Record<string, unknown>]> = [
      ['students', p.students, byTenant],
      ['staff', p.staff, byTenant],
      ['departments', p.departments, byTenant],
      ['class_sections', p.class_sections, byTenant],
      ['subjects', p.subjects, byTenant],
      ['grades', p.grades, { deleted_at: null, tenant_id: tenantId }],
      ['assessments', p.assessments, byTenant],
      ['invoices', p.invoices, byTenant],
      ['payments', p.payments, byTenant],
      ['attendance', p.attendance, byTenant],
      ['timetables', p.timetables, byTenant],
      ['timetable_entries', p.timetable_entries, byTenant],
      ['terms', p.terms, byTenant],
      ['academic_years', p.academic_years, byTenant],
    ];

    const tables: Record<string, unknown[]> = {};
    const truncatedTables: string[] = [];
    let totalRecords = 0;

    for (const [name, delegate, where] of specs) {
      const { rows, truncated } = await this.exportTable(delegate, where);
      tables[name] = rows;
      totalRecords += rows.length;
      if (truncated) truncatedTables.push(name);
    }

    const complete = truncatedTables.length === 0;
    const exportedAt = new Date();

    if (complete) {
      // Only a COMPLETE export advances the last-backup stamp — a truncated
      // artifact must not look like a healthy backup (R7-23).
      this.lastBackupTimes.set(tenantId, exportedAt);
      this.logger.log(
        `Export complete for tenant ${tenantId}: ${totalRecords} records across ${Object.keys(tables).length} tables`,
      );
    } else {
      this.logger.error(
        `Export TRUNCATED for tenant ${tenantId}: tables [${truncatedTables.join(', ')}] exceeded the ${this.maxRowsPerTable}-row safety cap; last-backup time NOT advanced`,
      );
    }

    return {
      exportedAt: exportedAt.toISOString(),
      tenantId,
      tables,
      metadata: {
        version: '1.0.0',
        tableCount: Object.keys(tables).length,
        totalRecords,
        complete,
      },
    };
  }
}
