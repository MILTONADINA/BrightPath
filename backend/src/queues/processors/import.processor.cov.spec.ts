import { NotImplementedException } from '@nestjs/common';
import { ImportProcessor } from './import.processor';
import { QueueJob } from './queue-job.interface';

jest.mock('../../common/ssrf-guard', () => ({ assertSafeFetchUrl: jest.fn() }));

const jobOf = (fileUrl: string) =>
  ({
    id: 'job-1',
    name: 'process-import',
    data: {
      fileUrl,
      entityType: 'students',
      tenantId: 'tenant-1',
      userId: 'user-1',
    },
    updateProgress: jest.fn(),
  }) as unknown as QueueJob & { updateProgress: jest.Mock };

describe('ImportProcessor row loop edges', () => {
  const processor = new ImportProcessor({} as never);

  it('skips blank lines and reports an empty import without failing the job', async () => {
    const job = jobOf('first_name,last_name\n\n   \n');
    await expect(processor.process(job)).resolves.toEqual({
      success: 0,
      failed: 0,
      errors: [],
    });
    expect(job.updateProgress).not.toHaveBeenCalled();
  });

  it('records a row-level failure and progress when a row error is not the contract failure', async () => {
    // Defensive branch: only a non-NotImplemented row error counts as a bad row.
    const original = Object.getOwnPropertyDescriptor(
      NotImplementedException,
      Symbol.hasInstance,
    );
    Object.defineProperty(NotImplementedException, Symbol.hasInstance, {
      value: () => false,
      configurable: true,
    });
    try {
      const job = jobOf('first_name,last_name\nJohn,Doe\n\nJane,Smith');
      const result = await processor.process(job);
      expect(result.success).toBe(0);
      expect(result.failed).toBe(2);
      expect(result.errors).toEqual([
        { row: 1, error: 'students bulk-import is not yet implemented' },
        { row: 3, error: 'students bulk-import is not yet implemented' },
      ]);
      expect(job.updateProgress).toHaveBeenCalledTimes(2);
      expect(job.updateProgress).toHaveBeenLastCalledWith(100);
    } finally {
      if (original)
        Object.defineProperty(
          NotImplementedException,
          Symbol.hasInstance,
          original,
        );
      else
        delete (NotImplementedException as unknown as Record<symbol, unknown>)[
          Symbol.hasInstance
        ];
    }
  });
});
