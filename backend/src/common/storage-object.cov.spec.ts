import { Logger } from '@nestjs/common';
import {
  insertOrCompensate,
  putStorageObject,
  type StorageBucket,
} from './storage-object';

function logger(): Logger {
  return { warn: jest.fn() } as unknown as Logger;
}

describe('storage object compensation edges', () => {
  it('stores a public url when the upload succeeds', async () => {
    const bucket: StorageBucket = {
      upload: jest.fn().mockResolvedValue({ error: null }),
      getPublicUrl: jest
        .fn()
        .mockReturnValue({ data: { publicUrl: 'https://cdn.example/a' } }),
      createSignedUrl: jest.fn(),
      remove: jest.fn(),
    };
    await expect(
      putStorageObject(
        bucket,
        'a.bin',
        { buffer: Buffer.from('a'), mimetype: 'text/plain' },
        logger(),
      ),
    ).resolves.toBe('https://cdn.example/a');
  });

  it('logs a cleanup that returns no observable result and rethrows the insert error', async () => {
    const bucket: StorageBucket = {
      upload: jest.fn(),
      getPublicUrl: jest.fn(),
      createSignedUrl: jest.fn(),
      remove: jest.fn().mockResolvedValue(undefined),
    };
    const log = logger();
    await expect(
      insertOrCompensate(
        bucket,
        'a.bin',
        async () => {
          throw new Error('insert failed');
        },
        log,
      ),
    ).rejects.toThrow('insert failed');
    expect(log.warn).toHaveBeenCalledWith(
      expect.stringContaining('no observable result'),
    );
  });

  it('logs a cleanup throw', async () => {
    const bucket: StorageBucket = {
      upload: jest.fn(),
      getPublicUrl: jest.fn(),
      createSignedUrl: jest.fn(),
      remove: jest.fn().mockRejectedValue('disk'),
    };
    const log = logger();
    await expect(
      insertOrCompensate(
        bucket,
        'b.bin',
        async () => {
          throw new Error('insert failed');
        },
        log,
      ),
    ).rejects.toThrow('insert failed');
    expect(log.warn).toHaveBeenCalledWith(expect.stringContaining('disk'));
  });
});
