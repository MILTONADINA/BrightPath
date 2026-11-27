import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { executeAndCheckpointImportRow } from './bulk-import-row-outcome.helper';
import type { BulkImportJobStore } from './bulk-import-job.store';
import type { BulkImportRowExecutor } from './bulk-import-row.executor';
import type {
  BulkImportJobRecord,
  PreparedBulkImportRow,
} from './bulk-import.types';

describe('import execution versus durable checkpoint outcomes', () => {
  const job = { id: 'job', next_row: 0 } as BulkImportJobRecord;
  const row = { sourceRow: 19, data: {} } as PreparedBulkImportRow;
  const recordOutcome = jest.fn();
  const defer = jest.fn();
  const fail = jest.fn();
  const execute = jest.fn();
  const store = { recordOutcome, defer, fail } as unknown as BulkImportJobStore;
  const executor = { execute } as unknown as BulkImportRowExecutor;
  beforeEach(() => {
    jest.resetAllMocks();
    execute.mockResolvedValue(undefined);
    recordOutcome.mockResolvedValue(undefined);
  });

  it.each([
    new UnauthorizedException(),
    new ForbiddenException(),
    new NotFoundException(),
  ])(
    'stops on a changed authorization/resource boundary (%s)',
    async (error) => {
      execute.mockRejectedValue(error);
      await expect(
        executeAndCheckpointImportRow(store, executor, job, row),
      ).resolves.toBe(false);
      expect(fail).toHaveBeenCalledWith(job, error.message);
      expect(recordOutcome).not.toHaveBeenCalled();
    },
  );

  it.each([
    [new ConflictException('duplicate'), 'duplicate'],
    [
      new BadRequestException({ message: ['invalid field', 17, 'bad date'] }),
      'invalid field; bad date',
    ],
    [new HttpException('invalid row', 422), 'invalid row'],
    [
      new BadRequestException({ details: 'not a public message' }),
      'Bad Request Exception',
    ],
  ])(
    'checkpoints a definitive row rejection with the source row (%s)',
    async (error, message) => {
      execute.mockRejectedValue(error);
      await expect(
        executeAndCheckpointImportRow(store, executor, job, row),
      ).resolves.toBe(true);
      expect(recordOutcome).toHaveBeenCalledWith(job, { row: 19, message });
      expect(defer).not.toHaveBeenCalled();
    },
  );

  it('never fabricates a row failure when the rejection checkpoint itself fails', async () => {
    execute.mockRejectedValue(new ConflictException('duplicate'));
    recordOutcome.mockRejectedValue(
      new BadRequestException('checkpoint rejected'),
    );
    await expect(
      executeAndCheckpointImportRow(store, executor, job, row),
    ).resolves.toBe(false);
    expect(recordOutcome).toHaveBeenCalledTimes(1);
    expect(defer).toHaveBeenCalledWith(job, 'checkpoint rejected', true);
    expect(fail).not.toHaveBeenCalled();
  });

  it('does not discard a valid row because the provider rate-limited the attempt', async () => {
    execute.mockRejectedValue(new HttpException('retry later', 429));
    await expect(
      executeAndCheckpointImportRow(store, executor, job, row),
    ).resolves.toBe(false);
    expect(defer).toHaveBeenCalledWith(job, 'retry later', true);
    expect(recordOutcome).not.toHaveBeenCalled();
  });

  it('does not report successful deferral when recording the indeterminate state fails', async () => {
    execute.mockRejectedValue('untyped provider failure');
    const outage = new Error('store unavailable');
    defer.mockRejectedValue(outage);
    await expect(
      executeAndCheckpointImportRow(store, executor, job, row),
    ).rejects.toBe(outage);
    expect(defer).toHaveBeenCalledWith(job, 'Import row failed', true);
    expect(recordOutcome).not.toHaveBeenCalled();
  });
});
