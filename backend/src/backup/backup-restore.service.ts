import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requireTenantId } from '../common/require-tenant-id';
import { BackupExportResult } from './backup.service';
import { buildRestoreRow } from './backup-restore-allowlist';
import { assertNoDerivedRows } from './backup-restore-derived-guard';
import { assertRestoreFksInTenant } from './backup-restore-fk-guard';
import {
  assertBackupNamesCaller,
  assertNoCascadeWipe,
  CLEAR_DIRECTIVE_KEY,
  parseClearDirective,
} from './backup-restore-guard.helper';
import { lockRestoreParents } from './backup-restore-lock.helper';

type RestoreRow = Record<string, unknown>;
type RestoreModel = {
  deleteMany: (args: { where: { tenant_id: string } }) => Promise<unknown>;
  createMany: (args: { data: RestoreRow[] }) => Promise<unknown>;
};

/**
 * BackupRestoreService — restore logic split from BackupService.
 */
@Injectable()
export class BackupRestoreService {
  private readonly logger = new Logger(BackupRestoreService.name);

  /**
   * Tables this service can actually restore, in FK-safe apply order
   * (academic_years before terms). Any table present in a backup but NOT
   * listed here is data we would silently drop — restore must fail loudly
   * rather than report success on partial data loss.
   */
  private static readonly RESTORE_ORDER = [
    'departments',
    'academic_years',
    'terms',
    'subjects',
  ] as const;

  private static readonly RESTORABLE_TABLES = new Set<string>(
    BackupRestoreService.RESTORE_ORDER,
  );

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
    clearedTables: string[];
    totalRecords: number;
  }> {
    requireTenantId(tenantId); // INV-TENANCY-012: before any query or delete
    this.validateEnvelope(tenantId, backup);

    // FAIL LOUDLY on partial restore. If the backup carries non-empty tables we
    // cannot restore, refuse rather than report success on silent data loss.
    const unhandled = Object.entries(backup.tables)
      .filter(
        ([name, rows]) =>
          name !== CLEAR_DIRECTIVE_KEY &&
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

    const { rows, cleared } = this.buildPlan(backup);
    const targets = [...rows.keys(), ...cleared];
    if (targets.length === 0) {
      return {
        success: true,
        restoredTables: [],
        clearedTables: [],
        totalRecords: 0,
      };
    }

    this.logger.warn(
      `Starting data restore for tenant ${tenantId} from backup dated ${backup.exportedAt}`,
    );

    const restoredTables: string[] = [];
    let totalRecords = 0;

    // The exposure counts and the destructive writes MUST share one
    // transaction: counting outside it let a child committed in between be
    // cascade-erased with both requests reporting success. Locking the target
    // parents FOR UPDATE first serialises direct FK inserts behind the restore;
    // SERIALIZABLE closes the transitive tail the row locks cannot reach.
    await this.prisma.$transaction(
      async (tx) => {
        restoredTables.length = 0;
        totalRecords = 0;
        await lockRestoreParents(tx, tenantId, targets);
        // Data-loss guard: deleting these parents cascades transitively
        // (grades, timetables, class_subjects, LMS material + raw-SQL discussion
        // forums, HOD/staff assignments, invoice items…). Abort before touching
        // anything if any of it is live or cannot be verified.
        await assertNoCascadeWipe(tx, tenantId, targets, new Set(targets));
        await assertNoDerivedRows(tx, tenantId, targets);
        for (const table of BackupRestoreService.RESTORE_ORDER) {
          const isCleared = cleared.has(table);
          const source = rows.get(table);
          if (!source && !isCleared) continue;
          const model = (tx as unknown as Record<string, RestoreModel>)[table];
          const data = (source ?? []).map((r) =>
            buildRestoreRow(table, r, tenantId),
          );
          await assertRestoreFksInTenant(tx as never, table, data, tenantId);
          await model.deleteMany({ where: { tenant_id: tenantId } });
          if (data.length > 0) {
            await model.createMany({ data });
            restoredTables.push(table);
            totalRecords += data.length;
          }
        }
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    this.logger.log(
      `Restore complete for tenant ${tenantId}: ${totalRecords} records across ${restoredTables.length} tables`,
    );

    return {
      success: true,
      restoredTables,
      clearedTables: [...cleared],
      totalRecords,
    };
  }

  private validateEnvelope(tenantId: string, backup: BackupExportResult): void {
    if (!backup.metadata || !backup.tables) {
      throw new BadRequestException(
        'Invalid backup format: missing metadata or tables',
      );
    }
    if (!backup.metadata.version) {
      throw new BadRequestException('Invalid backup format: missing version');
    }
    if (backup.metadata.complete === false) {
      throw new BadRequestException(
        'Invalid backup format: export is incomplete and cannot be restored. Generate a complete backup and retry.',
      );
    }
    assertBackupNamesCaller(backup.tenantId, tenantId);
  }

  /**
   * Decide what the restore will actually touch. An EMPTY row array carries no
   * data, so it is a no-op — emptying a table is destructive and must be asked
   * for explicitly via the `__clear_tables` directive.
   */
  private buildPlan(backup: BackupExportResult): {
    rows: Map<string, RestoreRow[]>;
    cleared: Set<string>;
  } {
    const cleared = parseClearDirective(
      backup.tables,
      BackupRestoreService.RESTORABLE_TABLES,
    );
    const rows = new Map<string, RestoreRow[]>();
    for (const table of BackupRestoreService.RESTORE_ORDER) {
      const value = backup.tables[table];
      if (!Array.isArray(value) || value.length === 0) continue;
      if (cleared.has(table)) {
        throw new BadRequestException(
          `${CLEAR_DIRECTIVE_KEY} lists "${table}" but the backup also carries ` +
            `rows for it — refusing an ambiguous restore. No changes were made.`,
        );
      }
      rows.set(table, value as RestoreRow[]);
    }
    return { rows, cleared };
  }
}
