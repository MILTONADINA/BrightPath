/**
 * PENDING-MIGRATION-COVERAGE: bulk_import_jobs @ 20260904180000_durable_bulk_import_jobs.sql
 */
import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PendingMigrationException } from '../common/pending-schema.helper';
import { PrismaService } from '../prisma/prisma.service';
import { BulkImportJobStore, bulkImportJobView } from './bulk-import-job.store';
import type { BulkImportJobRecord } from './bulk-import.types';

function job(
  overrides: Partial<BulkImportJobRecord> = {},
): BulkImportJobRecord {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    tenant_id: '22222222-2222-4222-8222-222222222222',
    organization_id: '33333333-3333-4333-8333-333333333333',
    created_by: '44444444-4444-4444-8444-444444444444',
    entity_type: 'students',
    request_fingerprint: 'f'.repeat(64),
    file_name: 'rows.csv',
    rows: [],
    status: 'pending',
    total_rows: 2,
    next_row: 0,
    processed_rows: 0,
    created_rows: 0,
    failed_rows: 0,
    errors: [],
    attempts: 0,
    max_attempts: 5,
    owner_token: null,
    current_row_started_at: null,
    cancel_requested_at: null,
    last_error: null,
    completed_at: null,
    created_at: new Date('2026-09-04T00:00:00Z'),
    updated_at: new Date('2026-09-04T00:00:00Z'),
    ...overrides,
  };
}

describe('BulkImportJobStore [PENDING MIGRATION — NOT DEPLOYED: bulk_import_jobs]', () => {
  const create = jest.fn();
  const findUnique = jest.fn();
  const findFirst = jest.fn();
  const updateMany = jest.fn();
  const executeRaw = jest.fn();
  const prisma = {
    bulk_import_jobs: { create, findUnique, findFirst, updateMany },
    $executeRaw: executeRaw,
  } as unknown as PrismaService;
  const store = new BulkImportJobStore(prisma);
  const input = {
    tenantId: 't',
    organizationId: 'o',
    actorId: 'a',
    entityType: 'students' as const,
    idempotencyKey: 'k'.repeat(64),
    fingerprint: 'f'.repeat(64),
    mapping: {},
    rows: [],
  };

  beforeEach(() => jest.resetAllMocks());

  it('recovers a lost insert acknowledgement by replaying the exact durable claim', async () => {
    const existing = job();
    create.mockRejectedValue(new Error('connection lost'));
    findUnique.mockResolvedValue(existing);
    await expect(store.createOrReplay(input)).resolves.toBe(existing);
  });

  it('does not misreport an ordinary database failure as an active-slot conflict', async () => {
    const outage = new Error('database unavailable');
    create.mockRejectedValue(outage);
    findUnique.mockResolvedValue(null);

    await expect(store.createOrReplay(input)).rejects.toBe(outage);
  });

  it('rejects reuse of one actor-scoped key for different row intent', async () => {
    create.mockRejectedValue(new Error('unique'));
    findUnique.mockResolvedValue(job({ request_fingerprint: 'x'.repeat(64) }));
    await expect(store.createOrReplay(input)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('returns an exact existing raw-intent claim before preflight is recomputed', async () => {
    const existing = job();
    findUnique.mockResolvedValue(existing);

    await expect(
      store.replayExact({
        tenantId: existing.tenant_id,
        actorId: existing.created_by,
        idempotencyKey: 'k'.repeat(64),
        fingerprint: existing.request_fingerprint,
      }),
    ).resolves.toBe(existing);
  });

  it('reports the absent durable job table as a named fail-closed 503', async () => {
    findUnique.mockRejectedValue(
      Object.assign(new Error('missing durable job table'), { code: 'P2021' }),
    );

    const failure = await store
      .replayExact({
        tenantId: 'tenant-1',
        actorId: 'actor-1',
        idempotencyKey: 'k'.repeat(64),
        fingerprint: 'f'.repeat(64),
      })
      .catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(PendingMigrationException);
    expect(failure).toMatchObject({
      feature: 'Durable bulk imports',
      migration: '20260904180000_durable_bulk_import_jobs.sql',
    });
    expect((failure as PendingMigrationException).getStatus()).toBe(503);
  });

  it('does not disguise an absent job table as an idempotency replay', async () => {
    create.mockRejectedValue(
      Object.assign(new Error('missing durable job table'), { code: 'P2021' }),
    );

    const failure = await store
      .createOrReplay(input)
      .catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(PendingMigrationException);
    expect(findUnique).not.toHaveBeenCalled();
  });

  it('turns a claim race into cancel_requested rather than falsely cancelling in-flight work', async () => {
    const pending = job();
    const processing = job({
      status: 'processing',
      owner_token: '55555555-5555-4555-8555-555555555555',
    });
    updateMany
      .mockResolvedValueOnce({ count: 0 })
      .mockResolvedValueOnce({ count: 1 });
    findFirst
      .mockResolvedValueOnce(processing)
      .mockResolvedValueOnce({ ...processing, status: 'cancel_requested' });
    const result = await store.cancel(pending);
    expect(result.status).toBe('cancel_requested');
    expect(updateMany.mock.calls[1][0].data.status).toBe('cancel_requested');
  });

  it('exposes stable source rows and never exposes stored payloads or keys', () => {
    const view = bulkImportJobView(
      job({
        status: 'completed_with_errors',
        processed_rows: 2,
        created_rows: 1,
        failed_rows: 1,
        errors: [{ row: 7, message: 'Duplicate admission number' }],
      }),
    );
    expect(view.errors).toEqual([
      { row: 7, message: 'Duplicate admission number' },
    ]);
    expect(view).not.toHaveProperty('rows');
    expect(view).not.toHaveProperty('request_fingerprint');
  });

  it('rejects retrying an old failed job while a newer job owns the active slot', async () => {
    const failed = job({ status: 'failed' });
    findFirst.mockResolvedValueOnce({ id: 'new-active-job' });

    await expect(store.retry(failed)).rejects.toBeInstanceOf(ConflictException);
    expect(updateMany).not.toHaveBeenCalled();
  });

  it('rejects conflicting raw intent before any new insert', async () => {
    findUnique.mockResolvedValue(job({ request_fingerprint: 'different' }));
    await expect(store.replayExact(input)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(create).not.toHaveBeenCalled();
  });

  it('reports a unique active-slot collision without a matching replay as a conflict', async () => {
    create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('unique active slot', {
        code: 'P2002',
        clientVersion: 'fixture',
      }),
    );
    findUnique.mockResolvedValue(null);
    await expect(store.createOrReplay(input)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('scopes owned lookup by tenant and initiating actor and hides missing jobs', async () => {
    const requested = job();
    findFirst.mockResolvedValue(null);
    await expect(
      store.owned(requested.id, requested.tenant_id, requested.created_by),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(findFirst).toHaveBeenCalledWith({
      where: {
        id: requested.id,
        tenant_id: requested.tenant_id,
        created_by: requested.created_by,
      },
    });
  });

  it('refuses cancellation while a started row still needs reconciliation', async () => {
    await expect(
      store.cancel(job({ status: 'reconciliation_required' })),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(updateMany).not.toHaveBeenCalled();
  });

  it.each([
    'completed',
    'completed_with_errors',
    'cancelled',
    'cancel_requested',
  ])('does not rewrite a %s job during cancellation', async (status) => {
    const current = job({ status });
    findFirst.mockResolvedValue(current);
    await expect(store.cancel(current)).resolves.toBe(current);
    expect(updateMany).not.toHaveBeenCalled();
  });

  it('does not retry a job whose durable status is still processing', async () => {
    await expect(
      store.retry(job({ status: 'processing' })),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(updateMany).not.toHaveBeenCalled();
  });

  it('retries under tenant and actor ownership while retaining the durable row cursor', async () => {
    const failed = job({ status: 'failed', next_row: 1, processed_rows: 1 });
    findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...failed, status: 'pending' });
    executeRaw.mockResolvedValue(1);
    await expect(store.retry(failed)).resolves.toMatchObject({
      status: 'pending',
      next_row: 1,
      processed_rows: 1,
    });
    const write = executeRaw.mock.calls[0][0];
    expect(write.values).toEqual([
      failed.id,
      failed.tenant_id,
      failed.created_by,
      'failed',
    ]);
    expect(write.text).toContain(
      "status = 'pending', attempts = 0, run_after = now()",
    );
    expect(write.text).toContain('owner_token = NULL, locked_at = NULL');
    expect(write.text).not.toMatch(/\b(?:next_row|rows)\s*=/);
  });

  it.each(['unique race', 'raw unique race', 'raw outage', 'outage'])(
    'reports retry write failure truthfully: %s',
    async (kind) => {
      const failure =
        kind === 'unique race'
          ? new Prisma.PrismaClientKnownRequestError('unique active slot', {
              code: 'P2002',
              clientVersion: 'fixture',
            })
          : kind.startsWith('raw')
            ? new Prisma.PrismaClientKnownRequestError('raw query failed', {
                code: 'P2010',
                clientVersion: 'fixture',
                meta: { code: kind === 'raw unique race' ? '23505' : '08006' },
              })
            : new Error('database unavailable');
      findFirst.mockResolvedValue(null);
      executeRaw.mockRejectedValue(failure);
      const attempt = store.retry(job({ status: 'failed' }));
      if (kind === 'unique race' || kind === 'raw unique race')
        await expect(attempt).rejects.toBeInstanceOf(ConflictException);
      else await expect(attempt).rejects.toBe(failure);
      expect(findFirst).toHaveBeenCalledTimes(1);
    },
  );

  it.each([
    {
      code: 'P2010',
      cause: { originalCode: '23505', kind: 'UniqueConstraintViolation' },
      conflict: true,
    },
    {
      code: 'P2010',
      cause: { originalCode: '08006', kind: 'ConnectionError' },
      conflict: false,
    },
    {
      code: 'P2010',
      cause: { originalCode: '23505', kind: 'UnknownError' },
      conflict: false,
    },
    { code: 'P2010', cause: undefined, conflict: false },
    { code: 'P1001', cause: undefined, conflict: false },
  ])(
    'classifies the observed adapter contract without hiding unrelated failures: %j',
    async ({ code, cause, conflict }) => {
      const failure = new Prisma.PrismaClientKnownRequestError(
        'adapter error',
        {
          code,
          clientVersion: 'fixture',
          meta: { driverAdapterError: { name: 'DriverAdapterError', cause } },
        },
      );
      findFirst.mockResolvedValue(null);
      executeRaw.mockRejectedValue(failure);
      const attempt = store.retry(job({ status: 'failed' }));
      if (conflict)
        await expect(attempt).rejects.toBeInstanceOf(ConflictException);
      else await expect(attempt).rejects.toBe(failure);
      expect(findFirst).toHaveBeenCalledTimes(1);
    },
  );

  it('filters malformed error entries and preserves totals beyond the response sample', () => {
    const errors = Array.from({ length: 51 }, (_, index) => ({
      row: index + 2,
      message: `Error ${index}`,
    }));
    const record = job({
      errors: [null, {}, { row: '2', message: 'bad' }, ...errors],
    });
    expect(bulkImportJobView(record)).toMatchObject({
      errors: errors.slice(0, 50),
      errorsTotal: 51,
      errorsTruncated: true,
    });
    expect(store.errors(record, 2, 25)).toEqual({
      data: errors.slice(25, 50),
      meta: { total: 51, page: 2, limit: 25, hasMore: true },
    });
    expect(store.errors(record, 3, 25)).toEqual({
      data: errors.slice(50),
      meta: { total: 51, page: 3, limit: 25, hasMore: false },
    });
    expect(store.errors(job({ errors: null }), 1, 25)).toEqual({
      data: [],
      meta: { total: 0, page: 1, limit: 25, hasMore: false },
    });
  });

  it.each([false, true])(
    'binds deferred work to its owner, caps retry delay, and propagates storage errors (indeterminate=%s)',
    async (indeterminate) => {
      const current = job({
        status: 'processing',
        owner_token: '55555555-5555-4555-8555-555555555555',
        attempts: 12,
      });
      executeRaw.mockResolvedValueOnce(1);
      await store.defer(current, 'x'.repeat(600), indeterminate);
      const query = executeRaw.mock.calls[0][0] as Prisma.Sql;
      expect(query.values).toEqual(
        expect.arrayContaining([
          current.id,
          current.tenant_id,
          current.owner_token,
          300,
          'x'.repeat(500),
          'reconciliation_required',
        ]),
      );
      const outage = new Error('defer could not persist');
      executeRaw.mockRejectedValueOnce(outage);
      await expect(
        store.defer(current, 'retry later', indeterminate),
      ).rejects.toBe(outage);
    },
  );

  it('binds a failed worker transition to its owner and preserves write failures', async () => {
    const current = job({
      status: 'processing',
      owner_token: '55555555-5555-4555-8555-555555555555',
    });
    executeRaw.mockResolvedValueOnce(1);
    await store.fail(current, 'x'.repeat(600));
    const query = executeRaw.mock.calls[0][0] as Prisma.Sql;
    expect(query.values).toEqual(
      expect.arrayContaining([
        current.id,
        current.tenant_id,
        current.owner_token,
        'x'.repeat(500),
      ]),
    );
    const outage = new Error('failed transition could not persist');
    executeRaw.mockRejectedValueOnce(outage);
    await expect(store.fail(current, 'revoked')).rejects.toBe(outage);
  });
});
