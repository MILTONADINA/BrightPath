/**
 * PENDING-MIGRATION-COVERAGE: bulk_import_jobs @ 20260904180000_durable_bulk_import_jobs.sql
 */
import { ServiceUnavailableException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { PendingMigrationException } from '../common/pending-schema.helper';
import { BulkImportJobStore } from './bulk-import-job.store';
import type { BulkImportJobRecord } from './bulk-import.types';

describe('import lease acknowledgements [PENDING MIGRATION — NOT DEPLOYED: bulk_import_jobs]', () => {
  const executeRaw = jest.fn();
  const queryRaw = jest.fn();
  const findFirst = jest.fn();
  const prisma = {
    $executeRaw: executeRaw,
    $queryRaw: queryRaw,
    bulk_import_jobs: { findFirst },
    $transaction: (work: (tx: unknown) => unknown) => work(prisma),
  };
  const store = new BulkImportJobStore(prisma as unknown as PrismaService);
  const job = {
    id: 'job-identity',
    tenant_id: 'tenant-identity',
    owner_token: 'lease-identity',
    next_row: 3,
    attempts: 1,
    max_attempts: 5,
  } as BulkImportJobRecord;

  beforeEach(() => {
    jest.resetAllMocks();
    executeRaw.mockResolvedValue(1);
  });

  it('returns the database-owned claim and rejects an absent claim as no work', async () => {
    queryRaw.mockResolvedValueOnce([job]).mockResolvedValueOnce([]);
    await expect(store.claimOne()).resolves.toBe(job);
    await expect(store.claimOne()).resolves.toBeNull();
    const query = queryRaw.mock.calls[0][0];
    expect(query.text).toContain('LIMIT 1 FOR UPDATE SKIP LOCKED');
    expect(query.values).toEqual([expect.stringMatching(/^[0-9a-f-]{36}$/)]);
  });

  it('requires one durable start acknowledgement, scoped to the exact owner and row', async () => {
    await expect(store.markRowStarted(job)).resolves.toBe(true);
    expect(executeRaw.mock.calls[0][0].values).toEqual([
      job.id,
      job.tenant_id,
      job.owner_token,
      3,
    ]);
    expect(findFirst).not.toHaveBeenCalled();
  });

  it('distinguishes a cancellation-before-start from a lost lease', async () => {
    executeRaw.mockResolvedValue(0);
    findFirst
      .mockResolvedValueOnce({ status: 'cancel_requested' })
      .mockResolvedValueOnce(null);
    await expect(store.markRowStarted(job)).resolves.toBe(false);
    await expect(store.markRowStarted(job)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(findFirst).toHaveBeenCalledWith({
      where: {
        id: job.id,
        tenant_id: job.tenant_id,
        owner_token: job.owner_token,
      },
      select: { status: true },
    });
  });

  it('requires a success or error checkpoint acknowledgement before advancing', async () => {
    await expect(store.recordOutcome(job)).resolves.toBeUndefined();
    expect(executeRaw.mock.calls[0][0].values).toEqual([
      1,
      0,
      '[]',
      job.id,
      job.tenant_id,
      job.owner_token,
      3,
    ]);
    const error = { row: 19, message: 'duplicate' };
    await store.recordOutcome(job, error);
    expect(executeRaw.mock.calls[1][0].values).toEqual([
      0,
      1,
      JSON.stringify([error]),
      job.id,
      job.tenant_id,
      job.owner_token,
      3,
    ]);
    executeRaw.mockResolvedValue(0);
    await expect(store.recordOutcome(job)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('requires an acknowledged safe release rather than silently accepting a stale or unresolved row', async () => {
    await expect(store.release(job)).resolves.toBeUndefined();
    expect(executeRaw.mock.calls[0][0].values).toEqual([
      job.id,
      job.tenant_id,
      job.owner_token,
    ]);
    executeRaw.mockResolvedValue(0);
    await expect(store.release(job)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('does not turn a missing lease table into a successful release', async () => {
    executeRaw.mockRejectedValue(
      Object.assign(new Error('missing table'), { code: 'P2021' }),
    );
    await expect(store.release(job)).rejects.toBeInstanceOf(
      PendingMigrationException,
    );
  });
});
