import { FileLifecycleService } from './file-lifecycle.service';
import { sha256Hex } from './file-quarantine.helper';
import { ErrorCode } from '../common/errors/error-codes';

const GOOD = Buffer.from('approved bytes');
const EVIL = Buffer.from('substituted bytes');

function blob(b: Buffer) {
  return {
    arrayBuffer: async () =>
      b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength),
  };
}

function setup(opts: {
  stored: Buffer;
  version?: string;
  scanner?: any;
  state?: string;
  copyError?: boolean;
}) {
  const row: any = {
    id: 'f1',
    path: 't1/documents/f1.pdf',
    lifecycle_state: opts.state ?? 'QUARANTINED',
    confirmed_hash: sha256Hex(GOOD),
    confirmed_version: 'etag-1',
  };
  const updates: any[] = [];
  const prisma: any = {
    file_records: {
      findFirst: jest.fn(async ({ where }) =>
        where.tenant_id === 't1' && where.id === 'f1' ? row : null,
      ),
      updateMany: jest.fn(async (args) => {
        updates.push(args);
        if (args.where.lifecycle_state !== row.lifecycle_state)
          return { count: 0 };
        Object.assign(row, args.data);
        return { count: 1 };
      }),
    },
  };
  const bucket = {
    list: jest.fn().mockResolvedValue({
      // The listing is a substring search; the version is read only from
      // the entry whose name equals the staged object exactly.
      data: [{ name: 'f1.pdf', metadata: { eTag: opts.version ?? 'etag-1' } }],
      error: null,
    }),
    copy: jest
      .fn()
      .mockResolvedValue(
        opts.copyError
          ? { data: null, error: { message: 'boom' } }
          : { data: {}, error: null },
      ),
    download: jest
      .fn()
      .mockResolvedValue({ data: blob(opts.stored), error: null }),
    upload: jest
      .fn()
      .mockResolvedValue(
        opts.copyError
          ? { data: null, error: { message: 'boom' } }
          : { data: {}, error: null },
      ),
  };
  const supabase: any = {
    getClient: () => ({ storage: { from: () => bucket } }),
  };
  const scanner =
    'scanner' in opts
      ? opts.scanner
      : { policy_version: 'p1', scan: jest.fn().mockResolvedValue('clean') };
  return {
    row,
    updates,
    bucket,
    service: new FileLifecycleService(prisma, supabase, scanner),
  };
}

describe('US-73.3 / FR-009 staging overwrite cannot become usable (BP-BLUEPRINT-0446-AC-001)', () => {
  it('the exact confirmed bytes promote to USABLE at an immutable address', async () => {
    const { service, row } = setup({ stored: GOOD });
    await expect(service.promote('t1', 'f1', 'admin')).resolves.toEqual({
      id: 'f1',
      lifecycle_state: 'USABLE',
      reason: null,
    });
    expect(row.promoted_path).toBe(`t1/promoted/f1/${sha256Hex(GOOD)}`);
  });

  it('overwritten staging bytes are REJECTED, never USABLE', async () => {
    const { service, row } = setup({ stored: EVIL });
    await expect(service.promote('t1', 'f1', 'admin')).resolves.toMatchObject({
      lifecycle_state: 'REJECTED',
      reason: 'hash_mismatch',
    });
    expect(row.lifecycle_state).toBe('REJECTED');
  });

  it('a replaced object version is REJECTED', async () => {
    const { service } = setup({ stored: GOOD, version: 'etag-2' });
    await expect(service.promote('t1', 'f1', 'admin')).resolves.toMatchObject({
      reason: 'version_mismatch',
    });
  });

  it('an infected scan is REJECTED', async () => {
    const { service } = setup({
      stored: GOOD,
      scanner: {
        policy_version: 'p1',
        scan: jest.fn().mockResolvedValue('infected'),
      },
    });
    await expect(service.promote('t1', 'f1', 'admin')).resolves.toMatchObject({
      reason: 'scan_not_clean',
    });
  });

  it('no scanner (OWNER-FILE-001 open) keeps the object QUARANTINED', async () => {
    const { service, row } = setup({ stored: GOOD, scanner: null });
    await expect(service.promote('t1', 'f1', 'admin')).rejects.toMatchObject({
      code: ErrorCode.FILE_NOT_USABLE,
    });
    expect(row.lifecycle_state).toBe('QUARANTINED');
  });

  it('FR-012 a resolved storage { error } on copy fails without a transition', async () => {
    const { service, updates } = setup({ stored: GOOD, copyError: true });
    await expect(service.promote('t1', 'f1', 'admin')).rejects.toMatchObject({
      code: ErrorCode.STORAGE_RESULT_ERROR,
    });
    expect(updates).toHaveLength(0);
  });
});

describe('FR-008 separately authorized transitions', () => {
  it('attach requires USABLE', async () => {
    const { service } = setup({ stored: GOOD });
    await expect(
      service.attach(
        't1',
        'f1',
        'student',
        '00000000-0000-4000-8000-000000000001',
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.FILE_NOT_USABLE,
    });
  });

  it('attach succeeds for a USABLE file, conditioned on the state', async () => {
    const { service, updates } = setup({ stored: GOOD, state: 'USABLE' });
    await service.attach('t1', 'f1', 'student', 'e1');
    expect(updates[0].where).toMatchObject({
      tenant_id: 't1',
      lifecycle_state: 'USABLE',
    });
  });

  it('reject moves QUARANTINED to REJECTED; a REJECTED file cannot be promoted', async () => {
    const { service, row } = setup({ stored: GOOD });
    await service.reject('t1', 'f1', 'admin');
    expect(row.lifecycle_state).toBe('REJECTED');
    await expect(service.promote('t1', 'f1', 'admin')).rejects.toMatchObject({
      code: ErrorCode.FILE_NOT_USABLE,
    });
  });

  it('another tenant gets FILE.NOT_FOUND (resource opacity)', async () => {
    const { service } = setup({ stored: GOOD });
    await expect(service.promote('t2', 'f1', 'admin')).rejects.toMatchObject({
      code: ErrorCode.FILE_NOT_FOUND,
    });
  });
});

describe('FR-008 concurrent transitions have exactly one winner', () => {
  function raced(row: Record<string, unknown>, scanner: unknown = null) {
    const prisma: any = {
      file_records: {
        findFirst: jest.fn().mockResolvedValue(row),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    };
    return {
      prisma,
      service: new FileLifecycleService(
        prisma,
        { getClient: jest.fn() } as any,
        scanner as any,
      ),
    };
  }
  const base = {
    id: 'f1',
    path: 'p',
    confirmed_hash: sha256Hex(GOOD),
    confirmed_version: 'e',
  };

  it('reject loses the race: FILE_NOT_USABLE changed_elsewhere, conditioned on the read state', async () => {
    const { service, prisma } = raced({
      ...base,
      lifecycle_state: 'QUARANTINED',
    });
    await expect(service.reject('t1', 'f1', 'admin')).rejects.toMatchObject({
      code: ErrorCode.FILE_NOT_USABLE,
      details: { reason: 'changed_elsewhere' },
    });
    expect(prisma.file_records.updateMany.mock.calls[0][0].where).toMatchObject(
      {
        tenant_id: 't1',
        lifecycle_state: 'QUARANTINED',
      },
    );
  });

  it('attach loses the race when the file stops being USABLE between read and write', async () => {
    const { service } = raced({ ...base, lifecycle_state: 'USABLE' });
    await expect(
      service.attach('t1', 'f1', 'student', 's1'),
    ).rejects.toMatchObject({
      code: ErrorCode.FILE_NOT_USABLE,
    });
  });

  it('reject refuses a file that is not QUARANTINED', async () => {
    const { service, prisma } = raced({ ...base, lifecycle_state: 'USABLE' });
    await expect(service.reject('t1', 'f1', 'admin')).rejects.toMatchObject({
      code: ErrorCode.FILE_NOT_USABLE,
    });
    expect(prisma.file_records.updateMany).not.toHaveBeenCalled();
  });

  it('promote refuses to scan a quarantined file that has no confirmed hash', async () => {
    const scanner = { policy_version: 'p', scan: jest.fn() };
    const { service } = raced(
      { ...base, confirmed_hash: null, lifecycle_state: 'QUARANTINED' },
      scanner,
    );
    await expect(service.promote('t1', 'f1', 'admin')).rejects.toMatchObject({
      code: ErrorCode.FILE_NOT_USABLE,
      details: { reason: 'hash_missing' },
    });
    expect(scanner.scan).not.toHaveBeenCalled();
  });
});
