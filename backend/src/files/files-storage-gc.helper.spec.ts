import { Logger } from '@nestjs/common';
import {
  purgeStoredObject,
  softDeleteFileRecord,
  purgeExpiredFileObjects,
  FILE_PURGE_BATCH,
  PURGE_FAILED_MARKER,
} from './files-storage-gc.helper';
import { PrismaService } from '../prisma/prisma.service';
import { asPrisma } from '../release-control/governed/testing/governed-memory.spec-helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * DATA-LOSS regression suite: a deleted file's BYTES must actually be destroyed
 * (no background GC job exists), while the ROW is retained as the audit trail.
 */
describe('files-storage-gc.helper', () => {
  const BUCKET = 'uploads';
  const TENANT = 'tenant-1';
  const PATH = 'tenant-1/document/2026/abc.pdf';

  let remove: jest.Mock;
  let from: jest.Mock;
  let client: {
    storage: { from: (b: string) => { remove: (p: string[]) => unknown } };
  };
  let logger: Logger;
  let logSpy: jest.SpyInstance;
  let warnSpy: jest.SpyInstance;
  let errorSpy: jest.SpyInstance;

  const makePrisma = (over: Record<string, jest.Mock> = {}) =>
    ({
      file_records: {
        findFirst: jest.fn().mockResolvedValue(null),
        update: jest.fn().mockResolvedValue({}),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        ...over,
      },
      // AZ-012: soft-delete resolves the caller's delete-authorizing role rows.
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: null }]),
      },
      // GR-11: the hold check locks no rows here, so nothing is held.
      $queryRaw: jest.fn().mockResolvedValue([]),
      $transaction(run: (tx: unknown) => unknown) {
        return run(this);
      },
    }) as unknown as PrismaService;

  beforeEach(() => {
    remove = jest
      .fn()
      .mockResolvedValue({ data: [{ name: PATH }], error: null });
    from = jest.fn().mockReturnValue({ remove });
    client = { storage: { from } } as never;
    logger = new Logger('test');
    logSpy = jest.spyOn(logger, 'log').mockImplementation(() => undefined);
    warnSpy = jest.spyOn(logger, 'warn').mockImplementation(() => undefined);
    errorSpy = jest.spyOn(logger, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => jest.restoreAllMocks());

  // ── purgeStoredObject ────────────────────────────────────────────────────

  it('destroys the storage object when no live row references it', async () => {
    const prisma = makePrisma();

    const outcome = await purgeStoredObject({
      prisma,
      client,
      logger,
      bucket: BUCKET,
      tenantId: TENANT,
      path: PATH,
    });

    expect(outcome).toBe('purged');
    expect(from).toHaveBeenCalledWith(BUCKET);
    expect(remove).toHaveBeenCalledWith([PATH]);
    expect(logSpy).toHaveBeenCalledWith(
      expect.stringContaining(`Storage object purged: ${BUCKET}/${PATH}`),
    );
  });

  it('scopes the still-referenced lookup by tenant_id (service_role bypasses RLS)', async () => {
    const findFirst = jest.fn().mockResolvedValue(null);
    const prisma = makePrisma({ findFirst });

    await purgeStoredObject({
      prisma,
      client,
      logger,
      bucket: BUCKET,
      tenantId: TENANT,
      path: PATH,
    });

    expect(findFirst).toHaveBeenCalledWith({
      where: { tenant_id: TENANT, path: PATH, deleted_at: null },
      select: { id: true },
    });
  });

  it('KEEPS the bytes when another live row still points at the same object', async () => {
    const findFirst = jest.fn().mockResolvedValue({ id: 'other-row' });
    const prisma = makePrisma({ findFirst });

    const outcome = await purgeStoredObject({
      prisma,
      client,
      logger,
      bucket: BUCKET,
      tenantId: TENANT,
      path: PATH,
    });

    expect(outcome).toBe('still-referenced');
    expect(remove).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('still referenced by live file_record other-row'),
    );
  });

  it('checks the supabase { error } result and logs at ERROR (never throws)', async () => {
    remove.mockResolvedValue({ data: null, error: { message: 'denied' } });
    const prisma = makePrisma();

    const outcome = await purgeStoredObject({
      prisma,
      client,
      logger,
      bucket: BUCKET,
      tenantId: TENANT,
      path: PATH,
    });

    expect(outcome).toBe('failed');
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining(PURGE_FAILED_MARKER),
    );
    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('denied'));
  });

  it('swallows a thrown storage/network error and logs at ERROR', async () => {
    remove.mockRejectedValue(new Error('socket hang up'));
    const prisma = makePrisma();

    const outcome = await purgeStoredObject({
      prisma,
      client,
      logger,
      bucket: BUCKET,
      tenantId: TENANT,
      path: PATH,
    });

    expect(outcome).toBe('failed');
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining('socket hang up'),
    );
  });

  // ── softDeleteFileRecord ─────────────────────────────────────────────────

  it('stamps deleted_at, KEEPS the row, and does NOT touch storage', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const prisma = makePrisma({ updateMany });

    await softDeleteFileRecord({
      prisma,
      client,
      logger,
      bucket: BUCKET,
      fileId: 'f1',
      tenantId: TENANT,
      userId: 'user-1',
    });

    expect(updateMany).toHaveBeenCalledWith({
      where: { id: 'f1', tenant_id: TENANT, deleted_at: null },
      data: { deleted_at: expect.any(Date) },
    });
    // The user-facing delete must stay RECOVERABLE: destroying the bytes here
    // would make one mis-click by an ADMIN permanently lose a medical scan,
    // with no restore endpoint and no confirmation step. The reaper does it
    // after the retention window instead.
    expect(remove).not.toHaveBeenCalled();
  });

  it('scopes the record lookup by tenant and throws FILE_NOT_FOUND without touching storage', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 0 });
    const update = jest.fn();
    const prisma = makePrisma({ updateMany, update });

    await expect(
      softDeleteFileRecord({
        prisma,
        client,
        logger,
        bucket: BUCKET,
        fileId: 'missing',
        tenantId: TENANT,
        userId: 'user-1',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.FILE_NOT_FOUND });

    expect(updateMany).toHaveBeenCalledWith({
      where: { id: 'missing', tenant_id: TENANT, deleted_at: null },
      data: { deleted_at: expect.any(Date) },
    });
    expect(update).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
  });

  it('throws a DomainException (not a bare Error) for a missing record', async () => {
    const prisma = makePrisma();
    await expect(
      softDeleteFileRecord({
        prisma,
        client,
        logger,
        bucket: BUCKET,
        fileId: 'missing',
        tenantId: TENANT,
        userId: 'user-1',
      }),
    ).rejects.toBeInstanceOf(DomainException);
  });

  // ── purgeExpiredFileObjects (the reaper the comment used to promise) ──────

  const dueRow = { id: 'f1', path: PATH, tenant_id: TENANT };

  const makeReaperPrisma = (
    rows: (typeof dueRow)[],
    over: Record<string, jest.Mock> = {},
  ) =>
    ({
      file_records: {
        // Honour the keyset cursor: the reaper now walks PAST unpurgeable rows,
        // so a fake that ignores `id: { gt: cursor }` would loop forever.
        findMany: jest.fn((args: { where?: { id?: { gt?: string } } }) => {
          const after = args?.where?.id?.gt;
          const start = after ? rows.findIndex((r) => r.id === after) + 1 : 0;
          return Promise.resolve(rows.slice(start));
        }),
        findFirst: jest.fn().mockResolvedValue(null),
        delete: jest.fn().mockResolvedValue({}),
        update: jest.fn().mockResolvedValue({}),
        ...over,
      },
      // GR-11: the hold check locks no rows here, so nothing is held.
      $queryRaw: jest.fn().mockResolvedValue([]),
      $transaction(run: (tx: unknown) => unknown) {
        return run(this);
      },
    }) as unknown as PrismaService;

  it('destroys the bytes of records deleted before the retention cutoff', async () => {
    const prisma = makeReaperPrisma([dueRow]);

    const res = await purgeExpiredFileObjects({
      prisma,
      client,
      logger,
      bucket: BUCKET,
    });

    expect(res).toEqual({ scanned: 1, purged: 1, failed: 0 });
    expect(remove).toHaveBeenCalledWith([PATH]);
    // The locator row goes too: it carries PII of its own (file_name, path)
    // and file_records has no purged_at column to mark instead.
    expect(
      (prisma as unknown as { file_records: { delete: jest.Mock } })
        .file_records.delete,
    ).toHaveBeenCalledWith({ where: { id: 'f1', tenant_id: 'tenant-1' } });
  });

  it('selects only rows past the cutoff, bounded and deterministically ordered', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const prisma = makeReaperPrisma([], { findMany });

    await purgeExpiredFileObjects({
      prisma,
      client,
      logger,
      bucket: BUCKET,
      retentionDays: 30,
    });

    const args = findMany.mock.calls[0][0];
    expect(args.take).toBe(FILE_PURGE_BATCH);
    expect(args.orderBy).toEqual({ id: 'asc' });
    expect(args.where.deleted_at.not).toBeNull();
    expect(args.where.deleted_at.lt).toBeInstanceOf(Date);
    // ~30 days back, not "now" and not the epoch.
    const ageDays =
      (Date.now() - (args.where.deleted_at.lt as Date).getTime()) / 86_400_000;
    expect(ageDays).toBeGreaterThan(29.9);
    expect(ageDays).toBeLessThan(30.1);
  });

  it('KEEPS the row when the purge fails, so the next sweep retries it', async () => {
    remove.mockResolvedValue({ data: null, error: { message: 'bucket down' } });
    const del = jest.fn();
    const prisma = makeReaperPrisma([dueRow], { delete: del });

    const res = await purgeExpiredFileObjects({
      prisma,
      client,
      logger,
      bucket: BUCKET,
    });

    expect(res).toEqual({ scanned: 1, purged: 0, failed: 1 });
    // "retry later", never "forget forever".
    expect(del).not.toHaveBeenCalled();
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining(PURGE_FAILED_MARKER),
    );
  });

  it('REFUSES to remove a path that is not a safe tenant-scoped key', async () => {
    const rogue = {
      id: 'f2',
      path: '../other-tenant/secret.pdf',
      tenant_id: TENANT,
    };
    const del = jest.fn();
    const prisma = makeReaperPrisma([rogue], { delete: del });

    const res = await purgeExpiredFileObjects({
      prisma,
      client,
      logger,
      bucket: BUCKET,
    });

    // Legacy rows predate assertSafeTenantPath (R74). Now that this code path
    // destroys bytes, an unvalidated stored path is a cross-tenant destruction
    // primitive — refuse rather than remove. It is SCREENED OUT rather than
    // attempted, so it consumes no batch budget and is never deleted (the row is
    // the only remaining pointer to bytes that still exist).
    expect(remove).not.toHaveBeenCalled();
    expect(res.scanned).toBe(0);
    expect(del).not.toHaveBeenCalled();
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining('CANNOT be purged'),
    );
  });

  // Head-of-line blocking: a permanently-unpurgeable row sorts FIRST by id, so
  // under a single ordered page it filled the batch every run and every
  // purgeable row behind it was starved forever — deleted PII retained
  // indefinitely, which is precisely what this reaper exists to prevent.
  it('does not let an unpurgeable row starve the purgeable rows behind it', async () => {
    const rogue = { id: 'f0', path: '../escape.pdf', tenant_id: TENANT };
    const good = { id: 'f1', path: PATH, tenant_id: TENANT };
    const del = jest.fn().mockResolvedValue({});
    const prisma = makeReaperPrisma([rogue, good], { delete: del });

    const res = await purgeExpiredFileObjects({
      prisma,
      client,
      logger,
      bucket: BUCKET,
      batchSize: 1,
    });

    expect(remove).toHaveBeenCalledWith([PATH]);
    expect(res.purged).toBe(1);
    expect(del).toHaveBeenCalledWith({
      where: { id: 'f1', tenant_id: 'tenant-1' },
    });
  });

  // ── Feature 55 GR-11: nothing under a hold in force is deleted ───────────

  describe('GR-11 evidence hold', () => {
    /** `holds` answers each hold check in turn; only `tx` can see holds. */
    const holdPrisma = (holds: boolean[], rows = [dueRow]) => {
      const seen = { inside: false, removedInside: [] as boolean[] };
      const answers = [...holds];
      const tx = {
        $queryRaw: (sql: TemplateStringsArray) =>
          Promise.resolve(
            sql.join('?').includes('file_records')
              ? [{ id: 'f1', organization_id: 'school-1' }]
              : [],
          ),
        evidence_holds: {
          findFirst: () =>
            Promise.resolve(answers.shift() ? { id: 'hold-1' } : null),
        },
        file_records: {
          findFirst: jest.fn().mockResolvedValue(null),
          delete: jest.fn().mockResolvedValue({}),
        },
      };
      remove.mockImplementation(() => {
        seen.removedInside.push(seen.inside);
        return Promise.resolve({ data: [], error: null });
      });
      const prisma = asPrisma({
        file_records: {
          findMany: jest.fn().mockResolvedValueOnce(rows).mockResolvedValue([]),
        },
        $transaction: async (run: (client: object) => Promise<unknown>) => {
          seen.inside = true;
          try {
            return await run(tx);
          } finally {
            seen.inside = false;
          }
        },
      });
      return { prisma, tx, seen };
    };
    const purgeOne = (prisma: PrismaService) =>
      purgeStoredObject({
        prisma,
        client,
        logger,
        bucket: BUCKET,
        tenantId: TENANT,
        path: PATH,
      });
    const sweep = (prisma: PrismaService) =>
      purgeExpiredFileObjects({ prisma, client, logger, bucket: BUCKET });

    it('purgeStoredObject keeps the bytes of a held file', async () => {
      const s = holdPrisma([true]);
      expect(await purgeOne(s.prisma)).toBe('held');
      expect(remove).not.toHaveBeenCalled();
    });

    it('purgeStoredObject removes unheld bytes inside the checking transaction', async () => {
      const s = holdPrisma([false]);
      expect(await purgeOne(s.prisma)).toBe('purged');
      expect(s.seen.removedInside).toEqual([true]);
    });

    it('the sweep removes neither the bytes nor the row of a held record', async () => {
      const s = holdPrisma([true]);
      expect(await sweep(s.prisma)).toEqual({
        scanned: 0,
        purged: 0,
        failed: 0,
      });
      expect(remove).not.toHaveBeenCalled();
      expect(s.tx.file_records.delete).not.toHaveBeenCalled();
    });

    it('purgeStoredObject removes nothing when the hold check cannot run', async () => {
      const prisma = asPrisma({
        $transaction: () => Promise.reject(new Error('lock timeout')),
      });
      expect(await purgeOne(prisma)).toBe('failed');
      expect(remove).not.toHaveBeenCalled();
      expect(errorSpy).toHaveBeenCalledWith(
        expect.stringContaining('lock timeout'),
      );
    });

    it('the sweep checks again in the transaction that deletes', async () => {
      // Unheld when scanned, held by the time the row is purged.
      const s = holdPrisma([false, true]);
      expect(await sweep(s.prisma)).toEqual({
        scanned: 1,
        purged: 0,
        failed: 0,
      });
      expect(remove).not.toHaveBeenCalled();
      expect(s.tx.file_records.delete).not.toHaveBeenCalled();
    });
  });
});
