/**
 * PENDING-MIGRATION-COVERAGE: bulk_import_jobs @ 20260904180000_durable_bulk_import_jobs.sql
 */
import { ConflictException, ServiceUnavailableException } from '@nestjs/common';
import { performance } from 'node:perf_hooks';
import { PendingMigrationException } from '../common/pending-schema.helper';
import { BackendProvisioningPending } from '../common/provisioning-saga.helper';
import { PrismaService } from '../prisma/prisma.service';
import { BulkImportJobStore } from './bulk-import-job.store';
import { BulkImportProcessorService } from './bulk-import-processor.service';
import { BulkImportRowExecutor } from './bulk-import-row.executor';
import type { BulkImportJobRecord } from './bulk-import.types';

function claimed(
  overrides: Partial<BulkImportJobRecord> = {},
): BulkImportJobRecord {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    tenant_id: 'tenant',
    organization_id: 'org',
    created_by: 'actor',
    entity_type: 'students',
    request_fingerprint: 'f',
    file_name: null,
    rows: [
      { sourceRow: 2, data: { admission_number: 'A' } },
      { sourceRow: 3, data: { admission_number: 'B' } },
      { sourceRow: 4, data: { admission_number: 'C' } },
    ],
    status: 'processing',
    total_rows: 3,
    next_row: 0,
    processed_rows: 0,
    created_rows: 0,
    failed_rows: 0,
    errors: [],
    attempts: 1,
    max_attempts: 5,
    owner_token: 'owner',
    current_row_started_at: null,
    cancel_requested_at: null,
    last_error: null,
    completed_at: null,
    created_at: new Date(),
    updated_at: new Date(),
    ...overrides,
  };
}

describe('BulkImportProcessorService [PENDING MIGRATION — NOT DEPLOYED: bulk_import_jobs]', () => {
  const claimOne = jest.fn();
  const markRowStarted = jest.fn();
  const recordOutcome = jest.fn();
  const release = jest.fn();
  const defer = jest.fn();
  const fail = jest.fn();
  const execute = jest.fn();
  const queryRaw = jest.fn();
  const findFirst = jest.fn();
  const findOrganization = jest.fn();
  const store = {
    claimOne,
    markRowStarted,
    recordOutcome,
    release,
    defer,
    fail,
  } as unknown as BulkImportJobStore;
  const executor = { execute } as unknown as BulkImportRowExecutor;
  const prisma = {
    bulk_import_jobs: { findFirst },
    $queryRaw: queryRaw,
    organizations: { findFirst: findOrganization },
  } as unknown as PrismaService;
  const processor = new BulkImportProcessorService(prisma, store, executor);

  beforeEach(() => {
    jest.clearAllMocks();
    claimOne.mockReset();
    findFirst.mockReset();
    execute.mockReset();
    recordOutcome.mockReset();
    markRowStarted.mockResolvedValue(true);
    queryRaw
      .mockReset()
      .mockResolvedValue([{ remaining: 0n, reconciliation: 0n }]);
    findFirst.mockResolvedValue({ status: 'processing' });
    findOrganization.mockResolvedValue({ id: 'org' });
    claimOne.mockResolvedValueOnce(claimed()).mockResolvedValueOnce(null);
    execute.mockResolvedValue(undefined);
  });

  it('INV-AUTHZ-156 also bounds zero-row jobs, which cannot consume the row budget', async () => {
    let claims = 0;
    claimOne.mockReset().mockImplementation(() => {
      claims++;
      if (claims > 21) throw new Error('zero-row job bound was removed');
      return Promise.resolve(claimed({ next_row: 3, total_rows: 3 }));
    });
    const result = await processor.drain(20, 10_000);
    expect(result.jobs).toBe(20);
    expect(result.rows).toBe(0);
    expect(claimOne).toHaveBeenCalledTimes(20);
    expect(release).toHaveBeenCalledTimes(20);
    expect(execute).not.toHaveBeenCalled();
  });

  it('honors the row bound and checkpoints each effect before releasing the lease', async () => {
    const result = await processor.drain(2, 10_000);
    expect(result).toEqual({
      jobs: 1,
      rows: 2,
      remaining: 0,
      reconciliation: 0,
    });
    expect(markRowStarted).toHaveBeenCalledTimes(2);
    expect(recordOutcome).toHaveBeenCalledTimes(2);
    expect(release).toHaveBeenCalledTimes(1);
  });

  it.each([
    {
      label: 'backward jump cannot extend an exhausted budget',
      wallJump: -3_600_000,
      elapsed: 10_001,
      expectedRows: 1,
    },
    {
      label: 'forward jump cannot consume unused budget',
      wallJump: 3_600_000,
      elapsed: 1,
      expectedRows: 3,
    },
  ])('$label', async ({ wallJump, elapsed, expectedRows }) => {
    let wall = 0;
    let monotonic = 0;
    const wallClock = jest.spyOn(Date, 'now').mockImplementation(() => wall);
    const elapsedClock = jest
      .spyOn(performance, 'now')
      .mockImplementation(() => monotonic);
    execute.mockImplementationOnce(async () => {
      wall += wallJump;
      monotonic = elapsed;
    });
    try {
      const result = await processor.drain(20, 10_000);
      expect(result.rows).toBe(expectedRows);
      expect(execute).toHaveBeenCalledTimes(expectedRows);
    } finally {
      wallClock.mockRestore();
      elapsedClock.mockRestore();
    }
  });

  it('does not report a successful drain when the durable job table is absent', async () => {
    claimOne.mockReset().mockResolvedValue(null);
    queryRaw.mockRejectedValue(
      Object.assign(new Error('missing durable job table'), { code: 'P2021' }),
    );

    const failure = await processor
      .drain(2, 10_000)
      .catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(PendingMigrationException);
    expect(failure).toMatchObject({
      feature: 'Durable bulk imports',
      migration: '20260904180000_durable_bulk_import_jobs.sql',
    });
    expect((failure as PendingMigrationException).getStatus()).toBe(503);
  });

  it('reports the database snapshot without changing backlog classes', async () => {
    queryRaw.mockResolvedValue([{ remaining: 7n, reconciliation: 3n }]);
    await expect(processor.drain(0)).resolves.toEqual({
      jobs: 0,
      rows: 0,
      remaining: 7,
      reconciliation: 3,
    });
    expect(claimOne).not.toHaveBeenCalled();
  });

  it.each([
    { label: 'missing row', snapshot: [] },
    {
      label: 'wrong count type',
      snapshot: [{ remaining: 0, reconciliation: 0n }],
    },
    {
      label: 'missing count',
      snapshot: [{ remaining: 0n, reconciliation: undefined }],
    },
    {
      label: 'unsafe integer',
      snapshot: [{ remaining: 9007199254740992n, reconciliation: 0n }],
    },
    {
      label: 'negative count',
      snapshot: [{ remaining: 0n, reconciliation: -1n }],
    },
  ])(
    'rejects an absent, malformed or unreportable backlog snapshot: $label',
    async ({ snapshot }) => {
      queryRaw.mockResolvedValue(snapshot);
      await expect(processor.drain(0)).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );
    },
  );

  it('stops before the next row when cancellation appears after a checkpoint', async () => {
    findFirst.mockResolvedValue({ status: 'cancel_requested' });
    const result = await processor.drain(20, 10_000);
    expect(result.rows).toBe(1);
    expect(execute).toHaveBeenCalledTimes(1);
    expect(release).toHaveBeenCalledTimes(1);
  });

  it('keeps an indeterminate provisioning result out of ordinary failure totals', async () => {
    execute.mockRejectedValue(
      new BackendProvisioningPending('reconcile-1', 'auth_dispatching'),
    );
    const result = await processor.drain(20, 10_000);
    expect(result.rows).toBe(0);
    expect(defer).toHaveBeenCalledWith(
      expect.anything(),
      expect.stringContaining('reconcile-1'),
      true,
    );
    expect(recordOutcome).not.toHaveBeenCalled();
    expect(release).not.toHaveBeenCalled();
  });

  it('records a typed row conflict with the original spreadsheet line and continues', async () => {
    execute.mockRejectedValueOnce(
      new ConflictException('Admission number exists'),
    );
    await processor.drain(1, 10_000);
    expect(recordOutcome).toHaveBeenCalledWith(expect.anything(), {
      row: 2,
      message: 'Admission number exists',
    });
  });

  it('terminalizes a recovered claim whose final row was already checkpointed', async () => {
    claimOne.mockReset();
    claimOne
      .mockResolvedValueOnce(
        claimed({
          next_row: 3,
          processed_rows: 3,
          created_rows: 3,
        }),
      )
      .mockResolvedValueOnce(null);

    const result = await processor.drain(20, 10_000);

    expect(result.rows).toBe(0);
    expect(release).toHaveBeenCalledTimes(1);
    expect(defer).not.toHaveBeenCalled();
    expect(execute).not.toHaveBeenCalled();
  });

  it('releases a cancellation that wins before the row-start checkpoint', async () => {
    markRowStarted.mockResolvedValue(false);

    await processor.drain(20, 10_000);

    expect(release).toHaveBeenCalledTimes(1);
    expect(execute).not.toHaveBeenCalled();
    expect(recordOutcome).not.toHaveBeenCalled();
  });

  it('fails closed without an effect when the school leaf was archived after enqueue', async () => {
    findOrganization.mockResolvedValue(null);

    await processor.drain(20, 10_000);

    expect(fail).toHaveBeenCalledWith(
      expect.anything(),
      expect.stringContaining('operational school'),
    );
    expect(markRowStarted).not.toHaveBeenCalled();
    expect(execute).not.toHaveBeenCalled();
  });

  it.each(['processing', 'cancel_requested'] as const)(
    'reconciles only the in-flight row before honoring a retained cancellation (%s)',
    async (status) => {
      claimOne.mockReset();
      claimOne
        .mockResolvedValueOnce({
          ...claimed(),
          status,
          current_row_started_at: new Date(),
          cancel_requested_at: new Date(),
        })
        .mockResolvedValueOnce(null);

      await processor.drain(20, 10_000);

      expect(execute).toHaveBeenCalledTimes(1);
      expect(recordOutcome).toHaveBeenCalledTimes(1);
      expect(release).toHaveBeenCalledTimes(1);
    },
  );

  it('lets an already-started student row reconcile after archival without authorizing a new row', async () => {
    claimOne.mockReset();
    claimOne
      .mockResolvedValueOnce(claimed({ current_row_started_at: new Date() }))
      .mockResolvedValueOnce(null);
    findOrganization.mockResolvedValue(null);

    const result = await processor.drain(1, 10_000);

    expect(result.rows).toBe(1);
    expect(execute).toHaveBeenCalledTimes(1);
    expect(recordOutcome).toHaveBeenCalledTimes(1);
    expect(fail).not.toHaveBeenCalled();
    expect(release).toHaveBeenCalledTimes(1);
  });

  it('hands a row-time 503 to cancellation-aware defer and never starts the next row', async () => {
    execute.mockImplementationOnce(async (activeJob: BulkImportJobRecord) => {
      activeJob.cancel_requested_at = new Date();
      throw new ServiceUnavailableException('dependency unavailable');
    });

    await processor.drain(20, 10_000);

    expect(execute).toHaveBeenCalledTimes(1);
    expect(defer).toHaveBeenCalledWith(
      expect.anything(),
      'dependency unavailable',
      true,
    );
    expect(recordOutcome).not.toHaveBeenCalled();
    expect(release).not.toHaveBeenCalled();
  });

  it('does not classify a failed success checkpoint as proof that the effect failed', async () => {
    recordOutcome.mockRejectedValueOnce(
      new ServiceUnavailableException('checkpoint acknowledgement lost'),
    );
    execute.mockImplementationOnce(async (activeJob: BulkImportJobRecord) => {
      activeJob.cancel_requested_at = new Date();
    });

    await processor.drain(20, 10_000);

    expect(execute).toHaveBeenCalledTimes(1);
    expect(recordOutcome).toHaveBeenCalledTimes(1);
    expect(defer).toHaveBeenCalledWith(
      expect.anything(),
      'checkpoint acknowledgement lost',
      true,
    );
    expect(release).not.toHaveBeenCalled();
  });

  it('releases cancellation before any row started without creating an effect', async () => {
    claimOne
      .mockReset()
      .mockResolvedValueOnce(
        claimed({
          status: 'cancel_requested',
          cancel_requested_at: new Date(),
        }),
      )
      .mockResolvedValueOnce(null);
    await processor.drain(20, 10_000);
    expect(release).toHaveBeenCalledTimes(1);
    expect(execute).not.toHaveBeenCalled();
    expect(recordOutcome).not.toHaveBeenCalled();
  });

  it('retains cancellation while an in-flight provisioning row requires reconciliation', async () => {
    claimOne.mockReset();
    claimOne
      .mockResolvedValueOnce(
        claimed({
          current_row_started_at: new Date(),
          cancel_requested_at: new Date(),
        }),
      )
      .mockResolvedValueOnce(null);
    execute.mockRejectedValueOnce(
      new BackendProvisioningPending('reconcile-cancelled', 'auth_dispatching'),
    );

    await processor.drain(20, 10_000);

    expect(execute).toHaveBeenCalledTimes(1);
    expect(defer).toHaveBeenCalledWith(
      expect.anything(),
      expect.stringContaining('reconcile-cancelled'),
      true,
    );
    expect(recordOutcome).not.toHaveBeenCalled();
    expect(release).not.toHaveBeenCalled();
  });

  it.each([
    ['a payload that is not a row array', { rows: 'junk' as never }],
    [
      'a row without a numeric source line',
      {
        rows: [
          { sourceRow: '2', data: {} },
          { sourceRow: 3, data: {} },
          { sourceRow: 4, data: {} },
        ] as never,
      },
    ],
    ['a row count that disagrees with the declared total', { total_rows: 5 }],
  ])(
    'defers for reconciliation, running no effect, on %s',
    async (_label, over) => {
      claimOne
        .mockReset()
        .mockResolvedValueOnce(claimed(over))
        .mockResolvedValueOnce(null);
      const result = await processor.drain(10, 10_000);
      expect(result.rows).toBe(0);
      expect(defer).toHaveBeenCalledWith(
        expect.objectContaining({ id: '11111111-1111-4111-8111-111111111111' }),
        'Stored import payload requires reconciliation',
        true,
      );
      expect(markRowStarted).not.toHaveBeenCalled();
      expect(execute).not.toHaveBeenCalled();
      expect(release).not.toHaveBeenCalled();
    },
  );
});
