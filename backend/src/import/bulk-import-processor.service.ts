import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { performance } from 'node:perf_hooks';
import { executeAndCheckpointImportRow } from './bulk-import-row-outcome.helper';
import {
  PENDING_MIGRATION,
  requireAppliedSchema,
} from '../common/pending-schema.helper';
import { PrismaService } from '../prisma/prisma.service';
import { BulkImportJobStore } from './bulk-import-job.store';
import { BulkImportRowExecutor } from './bulk-import-row.executor';
import type {
  BulkImportJobRecord,
  PreparedBulkImportRow,
} from './bulk-import.types';
import { operationalSchoolExists } from '../common/operational-school-scope.helper';

export interface BulkImportDrainResult {
  jobs: number;
  rows: number;
  remaining: number;
  reconciliation: number;
}

@Injectable()
export class BulkImportProcessorService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly store: BulkImportJobStore,
    private readonly executor: BulkImportRowExecutor,
  ) {}

  async drain(maxRows = 20, budgetMs = 45_000): Promise<BulkImportDrainResult> {
    const deadline = performance.now() + Math.max(1, budgetMs);
    let jobs = 0;
    let rows = 0;
    while (jobs < maxRows && rows < maxRows && performance.now() < deadline) {
      const job = await this.store.claimOne();
      if (!job) break;
      jobs++;
      rows += await this.process(job, maxRows - rows, deadline);
    }
    const [counts] = await requireAppliedSchema(
      'Durable bulk imports',
      PENDING_MIGRATION.DURABLE_BULK_IMPORT_JOBS,
      () =>
        this.prisma.$queryRaw<
          Array<{ remaining: bigint; reconciliation: bigint }>
        >(Prisma.sql`
          SELECT COUNT(*) FILTER (WHERE status='pending' AND run_after <= now()) AS remaining,
                 COUNT(*) FILTER (WHERE status='reconciliation_required') AS reconciliation
          FROM public.bulk_import_jobs
        `),
    );
    if (
      typeof counts?.remaining !== 'bigint' ||
      typeof counts?.reconciliation !== 'bigint'
    )
      throw new ServiceUnavailableException(
        'Import backlog measurement is unavailable',
      );
    const remaining = Number(counts.remaining);
    const reconciliation = Number(counts.reconciliation);
    if (
      [remaining, reconciliation].some(
        (value) => !Number.isSafeInteger(value) || value < 0,
      )
    )
      throw new ServiceUnavailableException(
        'Import backlog measurement exceeds the reporting range',
      );
    return { jobs, rows, remaining, reconciliation };
  }

  private async process(
    job: BulkImportJobRecord,
    maxRows: number,
    deadline: number,
  ): Promise<number> {
    if (
      (job.status === 'cancel_requested' || job.cancel_requested_at) &&
      !job.current_row_started_at
    ) {
      await this.store.release(job);
      return 0;
    }
    if (job.next_row >= job.total_rows) {
      await this.store.release(job);
      return 0;
    }
    const rows = this.parseRows(job.rows);
    if (!rows || rows.length !== job.total_rows || !rows[job.next_row]) {
      await this.store.defer(
        job,
        'Stored import payload requires reconciliation',
        true,
      );
      return 0;
    }
    let processed = 0;
    while (
      job.next_row < job.total_rows &&
      processed < maxRows &&
      performance.now() < deadline
    ) {
      const row = rows[job.next_row];
      const isRecoveredStudentRow =
        job.entity_type === 'students' && Boolean(job.current_row_started_at);
      if (
        !isRecoveredStudentRow &&
        !(await operationalSchoolExists(
          this.prisma,
          job.tenant_id,
          job.organization_id,
        ))
      ) {
        await this.store.fail(
          job,
          'Active operational school no longer exists',
        );
        return processed;
      }
      if (!(await this.store.markRowStarted(job))) {
        await this.store.release(job);
        return processed;
      }
      if (
        !(await executeAndCheckpointImportRow(
          this.store,
          this.executor,
          job,
          row,
        ))
      )
        return processed;
      job.next_row++;
      job.processed_rows++;
      job.current_row_started_at = null;
      job.attempts = 0;
      processed++;
      if (
        job.cancel_requested_at ||
        (await this.cancelRequested(job.id, job.tenant_id))
      )
        break;
    }
    await this.store.release(job);
    return processed;
  }

  private parseRows(value: unknown): PreparedBulkImportRow[] | null {
    if (!Array.isArray(value)) return null;
    const valid = value.every(
      (row) =>
        typeof row === 'object' &&
        row !== null &&
        typeof (row as { sourceRow?: unknown }).sourceRow === 'number' &&
        typeof (row as { data?: unknown }).data === 'object' &&
        (row as { data?: unknown }).data !== null,
    );
    return valid ? (value as PreparedBulkImportRow[]) : null;
  }

  private cancelRequested(id: string, tenantId: string): Promise<boolean> {
    return requireAppliedSchema(
      'Durable bulk imports',
      PENDING_MIGRATION.DURABLE_BULK_IMPORT_JOBS,
      async () => {
        const row = await this.prisma.bulk_import_jobs.findFirst({
          where: { id, tenant_id: tenantId },
          select: { status: true },
        });
        return row?.status === 'cancel_requested';
      },
    );
  }
}
