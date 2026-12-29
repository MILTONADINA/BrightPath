import { Injectable, Logger, PayloadTooLargeException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requireTenantId } from '../common/require-tenant-id';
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

type ExportClient = Record<string, FindManyDelegate>;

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
   * cursor-paginate ALL rows; this cap exists only as a runaway guard. Crossing
   * it aborts with a typed 413 before a partial page is appended, so callers
   * can never mistake a truncated artifact for a usable backup.
   */
  protected maxRowsPerTable = 1_000_000;

  /** Track last backup time per tenant in memory. */
  private readonly lastBackupTimes = new Map<string, Date>();

  constructor(private readonly prisma: PrismaService) {}

  getLastBackup(tenantId: string): Date | undefined {
    requireTenantId(tenantId);
    return this.lastBackupTimes.get(tenantId);
  }

  /**
   * Cursor-paginates a single table for one tenant, reading EVERY row (not a
   * truncated first page). Crossing the absolute safety cap fails loudly.
   */
  private async exportTable(
    delegate: FindManyDelegate,
    where: Record<string, unknown>,
  ): Promise<Array<{ id: string }>> {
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
      if (rows.length + page.length > this.maxRowsPerTable) {
        throw new PayloadTooLargeException(
          `Backup table exceeds the ${this.maxRowsPerTable}-row export limit; narrow or archive the tenant data before retrying.`,
        );
      }
      rows.push(...page);
      if (page.length < this.pageSize) {
        return rows;
      }
      cursor = page[page.length - 1].id;
    }
  }

  async exportData(tenantId: string): Promise<BackupExportResult> {
    requireTenantId(tenantId);
    this.logger.log(`Starting data export for tenant ${tenantId}`);

    // Every table must come from one MVCC snapshot. Reading each table through
    // the root client lets a payment/invoice update land between pages and
    // produces a backup whose financial rows never existed together. The
    // repeatable-read transaction is read-only in intent and is released before
    // the in-memory last-backup stamp advances.
    const snapshot = await this.prisma.$transaction(
      (tx) => this.exportAll(tx as unknown as ExportClient, tenantId),
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    const exportedAt = new Date();
    this.lastBackupTimes.set(tenantId, exportedAt);
    this.logger.log(
      `Export complete for tenant ${tenantId}: ${snapshot.totalRecords} records across ${Object.keys(snapshot.tables).length} tables`,
    );

    return {
      exportedAt: exportedAt.toISOString(),
      tenantId,
      tables: snapshot.tables,
      metadata: {
        version: '1.0.0',
        tableCount: Object.keys(snapshot.tables).length,
        totalRecords: snapshot.totalRecords,
        complete: true,
      },
    };
  }

  private async exportAll(
    p: ExportClient,
    tenantId: string,
  ): Promise<{ tables: Record<string, unknown[]>; totalRecords: number }> {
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
    let totalRecords = 0;

    for (const [name, delegate, where] of specs) {
      const rows = await this.exportTable(delegate, where);
      tables[name] = rows;
      totalRecords += rows.length;
    }
    return { tables, totalRecords };
  }
}
