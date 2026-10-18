import { Logger } from '@nestjs/common';
import { insertOrCompensate, type StorageBucket } from './storage-object';

describe('insertOrCompensate storage cleanup', () => {
  const bucket = (remove: jest.Mock): StorageBucket =>
    ({ remove }) as unknown as StorageBucket;

  it('reports a resolved cleanup error while preserving the insert failure', async () => {
    const insertError = new Error('database unavailable');
    const remove = jest
      .fn()
      .mockResolvedValue({ error: { message: 'storage unavailable' } });
    const logger = { warn: jest.fn() } as unknown as Logger;

    await expect(
      insertOrCompensate(
        bucket(remove),
        'tenant/documents/report.pdf',
        async () => {
          throw insertError;
        },
        logger,
      ),
    ).rejects.toBe(insertError);

    expect(remove).toHaveBeenCalledWith(['tenant/documents/report.pdf']);
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('storage unavailable'),
    );
  });

  it('does not report a cleanup failure when storage confirms success', async () => {
    const remove = jest.fn().mockResolvedValue({ error: null });
    const logger = { warn: jest.fn() } as unknown as Logger;

    await expect(
      insertOrCompensate(
        bucket(remove),
        'tenant/documents/report.pdf',
        () => {
          throw new Error('database unavailable');
        },
        logger,
      ),
    ).rejects.toThrow('database unavailable');

    expect(logger.warn).not.toHaveBeenCalled();
  });

  it('reports a missing mutation outcome instead of assuming cleanup', async () => {
    const remove = jest.fn().mockResolvedValue(undefined);
    const logger = { warn: jest.fn() } as unknown as Logger;

    await expect(
      insertOrCompensate(
        bucket(remove),
        'tenant/documents/report.pdf',
        () => {
          throw new Error('database unavailable');
        },
        logger,
      ),
    ).rejects.toThrow('database unavailable');

    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('storage returned no observable result'),
    );
  });
});
