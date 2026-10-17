import { InternalServerErrorException, Logger } from '@nestjs/common';
import {
  ASSIGNMENT_STORAGE_BUCKET,
  ATTACHMENT_PURGE_FAILED_MARKER,
  removeAttachmentStorageObject,
} from './assignment-file-object-delete.helper';

describe('removeAttachmentStorageObject (F0619)', () => {
  const TENANT = 'tenant-a';
  const KEY = 'tenant-a/assignments/a1/uuid-notes.pdf';

  let remove: jest.Mock;
  let from: jest.Mock;
  let client: any;
  let logger: Logger;
  let errorSpy: jest.SpyInstance;
  let warnSpy: jest.SpyInstance;
  let logSpy: jest.SpyInstance;

  beforeEach(() => {
    remove = jest.fn().mockResolvedValue({ error: null });
    from = jest.fn().mockReturnValue({ remove });
    client = { storage: { from } };
    logger = new Logger('test');
    errorSpy = jest.spyOn(logger, 'error').mockImplementation(() => undefined);
    warnSpy = jest.spyOn(logger, 'warn').mockImplementation(() => undefined);
    logSpy = jest.spyOn(logger, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => jest.restoreAllMocks());

  const run = (path: string | null | undefined, tenantId = TENANT) =>
    removeAttachmentStorageObject({
      client,
      logger,
      path,
      tenantId,
      fileId: 'file-1',
    });

  it('removes the object from the uploads bucket and logs the purge', async () => {
    await expect(run(KEY)).resolves.toBeUndefined();
    expect(from).toHaveBeenCalledWith(ASSIGNMENT_STORAGE_BUCKET);
    expect(ASSIGNMENT_STORAGE_BUCKET).toBe('uploads');
    expect(remove).toHaveBeenCalledWith([KEY]);
    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining(KEY));
  });

  it('F0619-regression: throws on a resolved { error } instead of silently continuing', async () => {
    // supabase-js RESOLVES with { error } and never throws — an unchecked call
    // is exactly how the bytes survived the delete.
    remove.mockResolvedValue({ error: { message: 'bucket unavailable' } });
    await expect(run(KEY)).rejects.toBeInstanceOf(InternalServerErrorException);
    const messages = errorSpy.mock.calls.map((c) => String(c[0]));
    expect(messages.length).toBeGreaterThan(0);
    expect(
      messages.some((m) => m.includes(ATTACHMENT_PURGE_FAILED_MARKER)),
    ).toBe(true);
    expect(messages.some((m) => m.includes('bucket unavailable'))).toBe(true);
  });

  it('F0619-regression: refuses a key belonging to another tenant and never calls remove', async () => {
    await expect(
      run('tenant-b/assignments/a1/victim.pdf'),
    ).rejects.toBeInstanceOf(InternalServerErrorException);
    expect(remove).not.toHaveBeenCalled();
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining(ATTACHMENT_PURGE_FAILED_MARKER),
    );
  });

  it('F0619-regression: refuses a traversal key that merely starts with the tenant prefix', async () => {
    await expect(
      run('tenant-a/../tenant-b/assignments/a1/victim.pdf'),
    ).rejects.toBeInstanceOf(InternalServerErrorException);
    expect(remove).not.toHaveBeenCalled();
  });

  it('preserves the no-key case: nothing to remove, caller may proceed', async () => {
    await expect(run(null)).resolves.toBeUndefined();
    await expect(run(undefined)).resolves.toBeUndefined();
    await expect(run('')).resolves.toBeUndefined();
    expect(remove).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalledTimes(3);
    expect(errorSpy).not.toHaveBeenCalled();
  });
});
