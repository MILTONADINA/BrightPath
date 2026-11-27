import { SupabaseFileObjectStoreAdapter } from './supabase-file-object-store.adapter';
import { SupabaseFileObjectStore } from './lifecycle/file-object-store';
import { SupabaseFileReadStorage } from './usage/files-read-storage.adapter';

const mkSupabase = (storage: Record<string, jest.Mock>) =>
  ({
    getClient: () => ({
      storage: { from: jest.fn().mockReturnValue(storage) },
    }),
  }) as never;
const blob = (text: string, size?: number) => ({
  arrayBuffer: async () => Uint8Array.from(Buffer.from(text)).buffer,
  size,
});

describe('SupabaseFileObjectStoreAdapter', () => {
  it('readObject lists the parent folder by name and returns eTag version, bytes and mimetype', async () => {
    const storage = {
      list: jest.fn().mockResolvedValue({
        data: [{ metadata: { eTag: 'e1', mimetype: 'text/plain' } }],
        error: null,
      }),
      download: jest.fn().mockResolvedValue({ data: blob('hi'), error: null }),
    };
    const out = await new SupabaseFileObjectStoreAdapter(
      mkSupabase(storage as never),
    ).readObject('b', 'dir/sub/f.txt');
    expect(storage.list).toHaveBeenCalledWith('dir/sub', {
      search: 'f.txt',
      limit: 1,
    });
    expect(out).toEqual({
      version: 'e1',
      bytes: Buffer.from('hi'),
      contentType: 'text/plain',
    });
  });

  it('readObject uses the root folder and updated_at when no eTag exists', async () => {
    const storage = {
      list: jest
        .fn()
        .mockResolvedValue({ data: [{ updated_at: 'ts' }], error: null }),
      download: jest.fn().mockResolvedValue({ data: blob('x'), error: null }),
    };
    const out = await new SupabaseFileObjectStoreAdapter(
      mkSupabase(storage as never),
    ).readObject('b', 'f.txt');
    expect(storage.list).toHaveBeenCalledWith('', {
      search: 'f.txt',
      limit: 1,
    });
    expect(out).toMatchObject({ version: 'ts', contentType: undefined });
  });

  it('readObject returns null for a missing entry or failed download and throws on list failure', async () => {
    const a = (list: unknown, download?: unknown) =>
      new SupabaseFileObjectStoreAdapter(
        mkSupabase({
          list: jest.fn().mockResolvedValue(list),
          download: jest.fn().mockResolvedValue(download),
        } as never),
      );
    await expect(
      a({ data: [], error: null }).readObject('b', 'p'),
    ).resolves.toBeNull();
    await expect(
      a({ data: null, error: null }).readObject('b', 'p'),
    ).resolves.toBeNull();
    await expect(
      a(
        { data: [{}], error: null },
        { data: null, error: { message: 'x' } },
      ).readObject('b', 'p'),
    ).resolves.toBeNull();
    await expect(
      a({ data: null, error: { message: 'x' } }).readObject('b', 'p'),
    ).rejects.toThrow('object store list failed');
  });

  it('writeOnce maps success, exists and provider failure', async () => {
    const w = (error: unknown) =>
      new SupabaseFileObjectStoreAdapter(
        mkSupabase({ upload: jest.fn().mockResolvedValue({ error }) } as never),
      );
    await expect(
      w(null).writeOnce('b', 'p', Buffer.from('a'), 'text/plain'),
    ).resolves.toBe('CREATED');
    await expect(
      w({ message: 'The resource already exists' }).writeOnce(
        'b',
        'p',
        Buffer.from('a'),
        't',
      ),
    ).resolves.toBe('EXISTS');
    await expect(
      w({ message: 'boom' }).writeOnce('b', 'p', Buffer.from('a'), 't'),
    ).rejects.toThrow('object store write failed');
  });

  it('createUploadCapability and signRead return undefined on provider error', async () => {
    const storage = {
      createSignedUploadUrl: jest
        .fn()
        .mockResolvedValue({ data: { signedUrl: 'u' }, error: null }),
      createSignedUrl: jest
        .fn()
        .mockResolvedValue({ data: { signedUrl: 's' }, error: null }),
    };
    const adapter = new SupabaseFileObjectStoreAdapter(
      mkSupabase(storage as never),
    );
    await expect(adapter.createUploadCapability('b', 'p')).resolves.toEqual({
      url: 'u',
    });
    await expect(adapter.signRead('b', 'p', 60, 'n.pdf')).resolves.toBe('s');
    expect(storage.createSignedUrl).toHaveBeenCalledWith('p', 60, {
      download: 'n.pdf',
    });
    await adapter.signRead('b', 'p', 60);
    expect(storage.createSignedUrl).toHaveBeenLastCalledWith('p', 60, {
      download: true,
    });
    storage.createSignedUploadUrl.mockResolvedValue({
      data: null,
      error: { message: 'x' },
    });
    storage.createSignedUrl.mockResolvedValue({
      data: null,
      error: { message: 'x' },
    });
    await expect(
      adapter.createUploadCapability('b', 'p'),
    ).resolves.toBeUndefined();
    await expect(adapter.signRead('b', 'p', 60)).resolves.toBeUndefined();
  });
});

describe('SupabaseFileObjectStore', () => {
  it('issues a capability and fails closed with a generic error when the provider refuses', async () => {
    const storage = {
      createSignedUploadUrl: jest
        .fn()
        .mockResolvedValue({ data: { signedUrl: 'u' }, error: null }),
    };
    const store = new SupabaseFileObjectStore(mkSupabase(storage as never));
    const before = Date.now();
    // INV-STORAGE-010: the disclosed expiry is the provider's 2 h lifetime.
    const issued = await store.issueUploadCapability('p');
    expect(issued.url).toBe('u');
    expect(issued.expires_at.getTime()).toBeGreaterThanOrEqual(
      before + 7200 * 1000,
    );
    storage.createSignedUploadUrl.mockResolvedValue({
      data: null,
      error: { message: 'secret-path' },
    });
    await expect(store.issueUploadCapability('p')).rejects.toMatchObject({
      message: expect.not.stringContaining('secret-path'),
    });
  });

  it('inspect hashes the bytes, bounds the head and handles missing or oversized objects', async () => {
    const download = jest.fn();
    const info = jest
      .fn()
      .mockResolvedValue({ data: null, error: { message: 'x' } });
    const store = new SupabaseFileObjectStore(
      mkSupabase({ download, info } as never),
    );
    download.mockResolvedValue({ data: null, error: { message: 'x' } });
    await expect(store.inspect('p', 10)).resolves.toBeNull();
    download.mockResolvedValue({ data: blob('abc'), error: null });
    const ok = await store.inspect('p', 10);
    expect(ok).toMatchObject({
      bytes: 3,
      sha256:
        'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    });
    expect(Buffer.from(ok!.head).toString()).toBe('abc');
    download.mockResolvedValue({ data: blob('abc', 99), error: null });
    await expect(store.inspect('p', 10)).resolves.toEqual({
      bytes: 99,
      sha256: '',
      head: new Uint8Array(),
      created_at: null,
    });
  });
});

describe('SupabaseFileReadStorage', () => {
  const realFetch = global.fetch;
  afterEach(() => {
    global.fetch = realFetch;
  });
  const storage = (createSignedUrl: jest.Mock) =>
    new SupabaseFileReadStorage(mkSupabase({ createSignedUrl } as never));

  it('sign forces download and returns null on provider failure', async () => {
    const csu = jest
      .fn()
      .mockResolvedValue({ data: { signedUrl: 'u' }, error: null });
    await expect(storage(csu).sign('p', 30)).resolves.toBe('u');
    expect(csu).toHaveBeenCalledWith('p', 30, { download: true });
    csu.mockResolvedValue({ data: null, error: { message: 'x' } });
    await expect(storage(csu).sign('p', 30)).resolves.toBeNull();
  });

  it('readRange fetches the exact range and returns the chunk', async () => {
    const csu = jest
      .fn()
      .mockResolvedValue({ data: { signedUrl: 'http://u' }, error: null });
    const f = jest.fn().mockResolvedValue({
      status: 206,
      arrayBuffer: async () => Uint8Array.from([1, 2, 3]).buffer,
    });
    global.fetch = f as never;
    await expect(storage(csu).readRange('p', 2, 4)).resolves.toEqual(
      Buffer.from([1, 2, 3]),
    );
    expect(f.mock.calls[0][1].headers).toEqual({ Range: 'bytes=2-4' });
    expect(csu).toHaveBeenCalledWith('p', 30, { download: true });
  });

  it('readRange accepts a whole-object 200 from offset 0 only', async () => {
    const csu = jest
      .fn()
      .mockResolvedValue({ data: { signedUrl: 'http://u' }, error: null });
    global.fetch = jest.fn().mockResolvedValue({
      status: 200,
      arrayBuffer: async () => Uint8Array.from([1, 2]).buffer,
    }) as never;
    await expect(storage(csu).readRange('p', 0, 1)).resolves.toHaveLength(2);
    await expect(storage(csu).readRange('p', 1, 2)).rejects.toThrow('HTTP 200');
  });

  it('readRange fails on unsigned path, non-range status and short reads', async () => {
    const bad = jest
      .fn()
      .mockResolvedValue({ data: null, error: { message: 'x' } });
    await expect(storage(bad).readRange('p', 0, 1)).rejects.toThrow(
      'refused to sign',
    );
    const csu = jest
      .fn()
      .mockResolvedValue({ data: { signedUrl: 'http://u' }, error: null });
    global.fetch = jest.fn().mockResolvedValue({
      status: 500,
      arrayBuffer: async () => new ArrayBuffer(0),
    }) as never;
    await expect(storage(csu).readRange('p', 0, 1)).rejects.toThrow('HTTP 500');
    global.fetch = jest.fn().mockResolvedValue({
      status: 206,
      arrayBuffer: async () => new ArrayBuffer(1),
    }) as never;
    await expect(storage(csu).readRange('p', 0, 3)).rejects.toThrow(
      '1 bytes for a 4-byte chunk',
    );
  });
});
