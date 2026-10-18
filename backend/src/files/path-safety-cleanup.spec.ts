import { Logger } from '@nestjs/common';
import { assertStoredObjectAllowed } from './path-safety.helper';
import { FileCategory } from './dto';

/**
 * Storage mutation outcomes must be observed: supabase-js RESOLVES with
 * `{ data, error }`; it does not throw for a refused mutation.
 *
 * `assertStoredObjectAllowed` deletes the rejected object before it can be
 * served (stored-XSS mitigation), but the callback was typed
 * `() => Promise<unknown>` and its result discarded — so a REFUSED delete
 * (rate limit, 5xx, revoked service key) was indistinguishable from a
 * successful one. The script-bearing object stayed in the public `uploads`
 * bucket at the uploader's own path, with no DB row and not one log line,
 * while the caller returned FILE_TYPE_NOT_ALLOWED as though the bytes were
 * gone.
 */
describe('assertStoredObjectAllowed — rejected-object cleanup', () => {
  let error: jest.SpyInstance;

  beforeEach(() => {
    error = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
  });
  afterEach(() => error.mockRestore());

  const rejectHtml = (remove: () => Promise<unknown>) =>
    assertStoredObjectAllowed(
      'tenant-1/documents/x.svg',
      FileCategory.DOCUMENT,
      'image/svg+xml',
      10,
      remove as () => Promise<{ error: { message?: string } | null }>,
    );

  it('REGRESSION: a refused delete is reported, not swallowed', async () => {
    // storage-js resolves this shape — it does NOT throw.
    const remove = jest
      .fn()
      .mockResolvedValue({ data: null, error: { message: 'rate limited' } });

    await expect(rejectHtml(remove)).rejects.toMatchObject({
      response: {
        code: 'FILE.TYPE_NOT_ALLOWED',
        details: { objectRemoved: false },
      },
    });
    expect(remove).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining('ORPHANED REJECTED UPLOAD'),
    );
    expect(error).toHaveBeenCalledWith(expect.stringContaining('rate limited'));
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining('tenant-1/documents/x.svg'),
    );
  });

  it('reports a clean delete as removed, with no operator alert', async () => {
    const remove = jest.fn().mockResolvedValue({ data: [{}], error: null });

    await expect(rejectHtml(remove)).rejects.toMatchObject({
      response: { details: { objectRemoved: true } },
    });
    expect(error).not.toHaveBeenCalled();
  });

  it('survives a client that DOES throw, and still reports the orphan', async () => {
    const remove = jest.fn().mockRejectedValue(new Error('socket hang up'));

    await expect(rejectHtml(remove)).rejects.toMatchObject({
      response: { details: { objectRemoved: false } },
    });
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining('socket hang up'),
    );
  });

  it('fails closed when a callback resolves without an observable outcome', async () => {
    const remove = jest.fn().mockResolvedValue(undefined);
    await expect(rejectHtml(remove)).rejects.toMatchObject({
      response: { details: { objectRemoved: false } },
    });
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining('no observable delete result'),
    );
  });

  it('applies the same reporting to the size cap', async () => {
    const remove = jest
      .fn()
      .mockResolvedValue({ data: null, error: { code: 'Boom' } });

    await expect(
      assertStoredObjectAllowed(
        'tenant-1/documents/big.pdf',
        FileCategory.DOCUMENT,
        'application/pdf',
        Number.MAX_SAFE_INTEGER,
        remove as () => Promise<{ error: { message?: string } | null }>,
      ),
    ).rejects.toMatchObject({
      response: {
        code: 'FILE.SIZE_EXCEEDED',
        details: { objectRemoved: false },
      },
    });
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining('ORPHANED REJECTED UPLOAD'),
    );
  });

  it('does not touch storage for an object that passes both checks', async () => {
    const remove = jest.fn();
    await expect(
      assertStoredObjectAllowed(
        'tenant-1/documents/ok.pdf',
        FileCategory.DOCUMENT,
        'application/pdf',
        10,
        remove as () => Promise<{ error: { message?: string } | null }>,
      ),
    ).resolves.toBeUndefined();
    expect(remove).not.toHaveBeenCalled();
  });
});
