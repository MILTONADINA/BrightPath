import {
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import {
  isMissingSchemaError,
  PENDING_MIGRATION,
  requireAppliedSchema,
} from '../common/pending-schema.helper';
import { PrismaService } from '../prisma/prisma.service';
import type {
  BulkImportEntityType,
  BulkImportJobRecord,
  BulkImportJobView,
  PreparedBulkImportRow,
} from './bulk-import.types';

const TERMINAL = new Set(['cancelled', 'completed', 'completed_with_errors']);
const ERROR_SAMPLE = 50;
const BULK_IMPORT_MIGRATION = PENDING_MIGRATION.DURABLE_BULK_IMPORT_JOBS;

function isUniqueImportConflict(error: unknown): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return false;
  const cause = (
    error.meta?.driverAdapterError as
      { cause?: { originalCode?: unknown; kind?: unknown } } | undefined
  )?.cause;
  return (
    error.code === 'P2002' ||
    (error.code === 'P2010' &&
      (error.meta?.code === '23505' ||
        (cause?.originalCode === '23505' &&
          cause.kind === 'UniqueConstraintViolation')))
  );
}

function errorsOf(value: unknown): Array<{ row: number; message: string }> {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is { row: number; message: string } =>
      typeof item === 'object' &&
      item !== null &&
      typeof (item as { row?: unknown }).row === 'number' &&
      typeof (item as { message?: unknown }).message === 'string',
  );
}

export function bulkImportJobView(job: BulkImportJobRecord): BulkImportJobView {
  const errors = errorsOf(job.errors);
  return {
    id: job.id,
    entityType: job.entity_type,
    fileName: job.file_name,
    status: job.status,
    totalRows: job.total_rows,
    processedRows: job.processed_rows,
    createdRows: job.created_rows,
    failedRows: job.failed_rows,
    errors: errors.slice(0, ERROR_SAMPLE),
    errorsTotal: errors.length,
    errorsTruncated: errors.length > ERROR_SAMPLE,
    canCancel: ['pending', 'processing', 'cancel_requested', 'failed'].includes(
      job.status,
    ),
    canRetry: ['failed', 'reconciliation_required'].includes(job.status),
    createdAt: job.created_at.toISOString(),
    completedAt: job.completed_at?.toISOString() ?? null,
  };
}

@Injectable()
export class BulkImportJobStore {
  constructor(private readonly prisma: PrismaService) {}

  async replayExact(input: {
    tenantId: string;
    actorId: string;
    idempotencyKey: string;
    fingerprint: string;
  }): Promise<BulkImportJobRecord | null> {
    return requireAppliedSchema(
      'Durable bulk imports',
      BULK_IMPORT_MIGRATION,
      async () => {
        const existing = (await this.prisma.bulk_import_jobs.findUnique({
          where: {
            tenant_id_created_by_idempotency_key: {
              tenant_id: input.tenantId,
              created_by: input.actorId,
              idempotency_key: input.idempotencyKey,
            },
          },
        })) as BulkImportJobRecord | null;
        if (existing && existing.request_fingerprint !== input.fingerprint) {
          throw new ConflictException(
            'Idempotency key was already used for a different import',
          );
        }
        return existing;
      },
    );
  }

  async createOrReplay(input: {
    tenantId: string;
    organizationId: string;
    actorId: string;
    entityType: BulkImportEntityType;
    idempotencyKey: string;
    fingerprint: string;
    fileName?: string;
    mapping: Record<string, string>;
    rows: PreparedBulkImportRow[];
  }): Promise<BulkImportJobRecord> {
    return requireAppliedSchema(
      'Durable bulk imports',
      BULK_IMPORT_MIGRATION,
      async () => {
        let createError: unknown;
        try {
          return (await this.prisma.bulk_import_jobs.create({
            data: {
              tenant_id: input.tenantId,
              organization_id: input.organizationId,
              created_by: input.actorId,
              entity_type: input.entityType,
              idempotency_key: input.idempotencyKey,
              request_fingerprint: input.fingerprint,
              file_name: input.fileName,
              mapping: input.mapping,
              rows: input.rows as unknown as Prisma.InputJsonValue,
              total_rows: input.rows.length,
            },
          })) as BulkImportJobRecord;
        } catch (error) {
          if (isMissingSchemaError(error)) throw error;
          createError = error;
          // A unique collision and a lost INSERT acknowledgement share one safe
          // recovery path: read the actor-scoped durable claim before deciding.
        }
        const existing = (await this.prisma.bulk_import_jobs.findUnique({
          where: {
            tenant_id_created_by_idempotency_key: {
              tenant_id: input.tenantId,
              created_by: input.actorId,
              idempotency_key: input.idempotencyKey,
            },
          },
        })) as BulkImportJobRecord | null;
        if (existing) {
          if (existing.request_fingerprint !== input.fingerprint) {
            throw new ConflictException(
              'Idempotency key was already used for a different import',
            );
          }
          return existing;
        }
        if (
          createError instanceof Prisma.PrismaClientKnownRequestError &&
          createError.code === 'P2002'
        ) {
          throw new ConflictException(
            'Another import is already active for this organization and record type',
          );
        }
        throw createError;
      },
    );
  }

  async owned(jobId: string, tenantId: string, actorId: string) {
    return requireAppliedSchema(
      'Durable bulk imports',
      BULK_IMPORT_MIGRATION,
      async () => {
        const job = (await this.prisma.bulk_import_jobs.findFirst({
          where: { id: jobId, tenant_id: tenantId, created_by: actorId },
        })) as BulkImportJobRecord | null;
        if (!job) throw new NotFoundException('Bulk import job not found');
        return job;
      },
    );
  }

  async claimOne(): Promise<BulkImportJobRecord | null> {
    const owner = randomUUID();
    return requireAppliedSchema(
      'Durable bulk imports',
      BULK_IMPORT_MIGRATION,
      () =>
        this.prisma.$transaction(async (tx) => {
          const jobs = await tx.$queryRaw<BulkImportJobRecord[]>(Prisma.sql`
            WITH candidate AS (
              SELECT id FROM public.bulk_import_jobs
              WHERE (
                status = 'pending' AND run_after <= now()
              ) OR (
                status IN ('processing', 'cancel_requested')
                AND locked_at < now() - interval '15 minutes'
              )
              ORDER BY run_after ASC, created_at ASC
              LIMIT 1 FOR UPDATE SKIP LOCKED
            )
            UPDATE public.bulk_import_jobs AS job
            SET status = CASE WHEN job.status = 'cancel_requested'
                              THEN 'cancel_requested' ELSE 'processing' END,
                attempts = job.attempts + 1,
                owner_token = ${owner}::uuid,
                locked_at = now(), updated_at = now()
            FROM candidate WHERE job.id = candidate.id
            RETURNING job.*
          `);
          return jobs[0] ?? null;
        }),
    );
  }

  async markRowStarted(job: BulkImportJobRecord): Promise<boolean> {
    return requireAppliedSchema(
      'Durable bulk imports',
      BULK_IMPORT_MIGRATION,
      async () => {
        const updated = await this.prisma.$executeRaw(Prisma.sql`
          UPDATE public.bulk_import_jobs
          SET current_row_started_at = COALESCE(current_row_started_at, now()),
              locked_at = now(), updated_at = now()
          WHERE id = ${job.id}::uuid AND tenant_id = ${job.tenant_id}::uuid
            AND owner_token = ${job.owner_token}::uuid
          AND (status = 'processing' OR
               (status = 'cancel_requested' AND current_row_started_at IS NOT NULL))
          AND next_row = ${job.next_row}
        `);
        if (updated === 1) return true;
        const current = await this.prisma.bulk_import_jobs.findFirst({
          where: {
            id: job.id,
            tenant_id: job.tenant_id,
            owner_token: job.owner_token,
          },
          select: { status: true },
        });
        if (current?.status === 'cancel_requested') return false;
        throw new ServiceUnavailableException(
          'Bulk import row lease could not be durably marked',
        );
      },
    );
  }

  async recordOutcome(
    job: BulkImportJobRecord,
    error?: { row: number; message: string },
  ): Promise<void> {
    const errorJson = JSON.stringify(error ? [error] : []);
    await requireAppliedSchema(
      'Durable bulk imports',
      BULK_IMPORT_MIGRATION,
      async () => {
        const updated = await this.prisma.$executeRaw(Prisma.sql`
          UPDATE public.bulk_import_jobs
          SET next_row = next_row + 1, processed_rows = processed_rows + 1,
              created_rows = created_rows + ${error ? 0 : 1},
              failed_rows = failed_rows + ${error ? 1 : 0},
              errors = errors || ${errorJson}::jsonb,
              attempts = 0, current_row_started_at = NULL,
              locked_at = now(), updated_at = now()
          WHERE id = ${job.id}::uuid AND tenant_id = ${job.tenant_id}::uuid
            AND owner_token = ${job.owner_token}::uuid
            AND status IN ('processing', 'cancel_requested')
            AND next_row = ${job.next_row}
        `);
        if (updated !== 1) {
          throw new ServiceUnavailableException(
            'Bulk import row outcome could not be durably checkpointed',
          );
        }
      },
    );
  }

  async defer(
    job: BulkImportJobRecord,
    message: string,
    indeterminate: boolean,
  ): Promise<void> {
    const exhausted = job.attempts >= job.max_attempts;
    const reconcile = indeterminate || exhausted;
    const delaySeconds = Math.min(300, 2 ** Math.max(1, job.attempts));
    await requireAppliedSchema(
      'Durable bulk imports',
      BULK_IMPORT_MIGRATION,
      () =>
        this.prisma.$executeRaw(Prisma.sql`
          UPDATE public.bulk_import_jobs
          SET status = CASE
                WHEN status = 'cancel_requested' AND ${indeterminate}
                  THEN 'reconciliation_required'
                WHEN status = 'cancel_requested' THEN 'cancelled'
                ELSE ${reconcile ? 'reconciliation_required' : 'pending'} END,
              completed_at = CASE
                WHEN status = 'cancel_requested' AND NOT ${indeterminate}
                  THEN now() ELSE completed_at END,
              rows = CASE
                WHEN status = 'cancel_requested' AND NOT ${indeterminate}
                  THEN '[]'::jsonb ELSE rows END,
              mapping = CASE
                WHEN status = 'cancel_requested' AND NOT ${indeterminate}
                  THEN '{}'::jsonb ELSE mapping END,
              run_after = now() + (${delaySeconds} * interval '1 second'),
              owner_token = NULL, locked_at = NULL,
              last_error = ${message.slice(0, 500)}, updated_at = now()
          WHERE id = ${job.id}::uuid AND tenant_id = ${job.tenant_id}::uuid
            AND owner_token = ${job.owner_token}::uuid
            AND status IN ('processing', 'cancel_requested')
        `),
    );
  }

  async fail(job: BulkImportJobRecord, message: string): Promise<void> {
    await requireAppliedSchema(
      'Durable bulk imports',
      BULK_IMPORT_MIGRATION,
      () =>
        this.prisma.$executeRaw(Prisma.sql`
          UPDATE public.bulk_import_jobs
          SET status = CASE
                WHEN cancel_requested_at IS NOT NULL
                     AND current_row_started_at IS NOT NULL
                  THEN 'reconciliation_required'
                WHEN status = 'cancel_requested' OR cancel_requested_at IS NOT NULL
                  THEN 'cancelled'
                ELSE 'failed' END,
              completed_at = CASE WHEN (status = 'cancel_requested'
                                          OR cancel_requested_at IS NOT NULL)
                                         AND current_row_started_at IS NULL
                                  THEN now() ELSE completed_at END,
              rows = CASE WHEN (status = 'cancel_requested'
                                  OR cancel_requested_at IS NOT NULL)
                                 AND current_row_started_at IS NULL
                          THEN '[]'::jsonb ELSE rows END,
              mapping = CASE WHEN (status = 'cancel_requested'
                                     OR cancel_requested_at IS NOT NULL)
                                    AND current_row_started_at IS NULL
                             THEN '{}'::jsonb ELSE mapping END,
              owner_token = NULL, locked_at = NULL,
              last_error = ${message.slice(0, 500)}, updated_at = now()
          WHERE id = ${job.id}::uuid AND tenant_id = ${job.tenant_id}::uuid
            AND owner_token = ${job.owner_token}::uuid
            AND status IN ('processing', 'cancel_requested')
        `),
    );
  }

  async release(job: BulkImportJobRecord): Promise<void> {
    await requireAppliedSchema(
      'Durable bulk imports',
      BULK_IMPORT_MIGRATION,
      async () => {
        const updated = await this.prisma.$executeRaw(Prisma.sql`
          UPDATE public.bulk_import_jobs
          SET status = CASE
                WHEN status = 'cancel_requested' OR cancel_requested_at IS NOT NULL
                  THEN 'cancelled'
                WHEN next_row >= total_rows AND failed_rows > 0 THEN 'completed_with_errors'
                WHEN next_row >= total_rows THEN 'completed'
                ELSE 'pending' END,
              completed_at = CASE WHEN status = 'cancel_requested'
                                       OR cancel_requested_at IS NOT NULL
                                       OR next_row >= total_rows
                                  THEN now() ELSE completed_at END,
              rows = CASE WHEN status = 'cancel_requested'
                               OR cancel_requested_at IS NOT NULL
                               OR next_row >= total_rows
                          THEN '[]'::jsonb ELSE rows END,
              mapping = CASE WHEN status = 'cancel_requested'
                                  OR cancel_requested_at IS NOT NULL
                                  OR next_row >= total_rows
                             THEN '{}'::jsonb ELSE mapping END,
              owner_token = NULL, locked_at = NULL, run_after = now(), updated_at = now()
          WHERE id = ${job.id}::uuid AND tenant_id = ${job.tenant_id}::uuid
            AND owner_token = ${job.owner_token}::uuid
            AND status IN ('processing', 'cancel_requested')
            AND current_row_started_at IS NULL
        `);
        if (updated !== 1) {
          throw new ServiceUnavailableException(
            'Bulk import lease cannot release an unresolved row or stale owner',
          );
        }
      },
    );
  }

  async cancel(job: BulkImportJobRecord): Promise<BulkImportJobRecord> {
    return requireAppliedSchema(
      'Durable bulk imports',
      BULK_IMPORT_MIGRATION,
      async () => {
        let current = job;
        for (let attempt = 0; attempt < 2; attempt++) {
          if (current.status === 'reconciliation_required') {
            throw new ConflictException(
              'Reconcile the indeterminate row before cancelling this import',
            );
          }
          if (
            TERMINAL.has(current.status) ||
            current.status === 'cancel_requested'
          )
            break;
          const result = await this.prisma.bulk_import_jobs.updateMany({
            where: {
              id: current.id,
              tenant_id: current.tenant_id,
              created_by: current.created_by,
              status: current.status,
            },
            data:
              current.status === 'processing'
                ? {
                    status: 'cancel_requested',
                    cancel_requested_at: new Date(),
                    updated_at: new Date(),
                  }
                : {
                    status: 'cancelled',
                    cancel_requested_at: new Date(),
                    completed_at: new Date(),
                    rows: [],
                    mapping: {},
                    updated_at: new Date(),
                  },
          });
          if (result.count === 1) break;
          current = await this.owned(
            current.id,
            current.tenant_id,
            current.created_by,
          );
        }
        return this.owned(job.id, job.tenant_id, job.created_by);
      },
    );
  }

  async retry(job: BulkImportJobRecord): Promise<BulkImportJobRecord> {
    return requireAppliedSchema(
      'Durable bulk imports',
      BULK_IMPORT_MIGRATION,
      async () => {
        if (!['failed', 'reconciliation_required'].includes(job.status)) {
          throw new ConflictException(
            'Only failed or reconciliation-required imports can be retried',
          );
        }
        const competing = await this.prisma.bulk_import_jobs.findFirst({
          where: {
            tenant_id: job.tenant_id,
            organization_id: job.organization_id,
            entity_type: job.entity_type,
            id: { not: job.id },
            status: {
              in: [
                'pending',
                'processing',
                'cancel_requested',
                'reconciliation_required',
              ],
            },
          },
          select: { id: true },
        });
        if (competing) {
          throw new ConflictException(
            'Another import is already active for this organization and record type',
          );
        }
        try {
          // Eligibility is compared with PostgreSQL now() by claimOne. Use
          // that same authority here; a skewed host must not defer a retry.
          await this.prisma.$executeRaw(Prisma.sql`
            UPDATE public.bulk_import_jobs
            SET status = 'pending', attempts = 0, run_after = now(),
                owner_token = NULL, locked_at = NULL, last_error = NULL,
                updated_at = now()
            WHERE id = ${job.id}::uuid AND tenant_id = ${job.tenant_id}::uuid
              AND created_by = ${job.created_by}::uuid AND status = ${job.status}
          `);
        } catch (error) {
          if (isUniqueImportConflict(error)) {
            throw new ConflictException(
              'Another import is already active for this organization and record type',
            );
          }
          throw error;
        }
        return this.owned(job.id, job.tenant_id, job.created_by);
      },
    );
  }

  errors(job: BulkImportJobRecord, page: number, limit: number) {
    const all = errorsOf(job.errors);
    const start = (page - 1) * limit;
    return {
      data: all.slice(start, start + limit),
      meta: {
        total: all.length,
        page,
        limit,
        hasMore: start + limit < all.length,
      },
    };
  }
}
