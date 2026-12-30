import { AuditService } from '../audit/audit.service';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { SyncPushSecurityRoundDto } from './dto/sync-push-security-round.dto';
import { upsertSecurityRound } from './sync-security-round.runner';
import { timestampMatchesVersion } from '../common/timestamp-version';

type Round = {
  id: string;
  tenant_id: string;
  officer_id: string;
  checkpoint: string;
  status: string;
  notes: string;
  updated_at: Date;
};

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe('upsertSecurityRound optimistic concurrency', () => {
  const TENANT = '11111111-1111-4111-8111-111111111111';
  const OTHER_TENANT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const USER = '22222222-2222-4222-8222-222222222222';
  const ROUND = '33333333-3333-4333-8333-333333333333';
  const OTHER_ROUND = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  const BASE = new Date('2026-08-14T08:00:00.000Z');

  function statefulPrisma(forceConcurrentReads = false) {
    const rows: Round[] = [
      {
        id: ROUND,
        tenant_id: TENANT,
        officer_id: USER,
        checkpoint: 'ORIGINAL-CHECKPOINT',
        status: 'clear',
        notes: 'ORIGINAL-NOTES',
        updated_at: new Date(BASE),
      },
      {
        id: OTHER_ROUND,
        tenant_id: OTHER_TENANT,
        officer_id: 'other-officer',
        checkpoint: 'OTHER-TENANT-CHECKPOINT',
        status: 'clear',
        notes: 'OTHER-TENANT-NOTES',
        updated_at: new Date(BASE),
      },
    ];
    const bothRead = deferred();
    const writerACommitted = deferred();
    let initialReads = 0;
    const find = (where: Record<string, unknown>) =>
      rows.find(
        (row) =>
          row.id === where.id &&
          (where.tenant_id === undefined || row.tenant_id === where.tenant_id),
      );
    const order = async (data: Record<string, unknown>) => {
      if (data.checkpoint === 'WRITER-B-CHECKPOINT') {
        await writerACommitted.promise;
      }
    };
    const apply = (row: Round, data: Record<string, unknown>) => {
      Object.assign(row, data);
      if (data.checkpoint === 'WRITER-A-CHECKPOINT') writerACommitted.resolve();
      return { ...row };
    };

    const rounds = {
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) => {
          const row = find(where);
          if (
            forceConcurrentReads &&
            row?.id === ROUND &&
            row.updated_at.getTime() === BASE.getTime() &&
            initialReads < 2
          ) {
            initialReads += 1;
            if (initialReads === 2) bothRead.resolve();
            await bothRead.promise;
          }
          return row ? { ...row } : null;
        },
      ),
      update: jest.fn(
        async ({
          where,
          data,
        }: {
          where: Record<string, unknown>;
          data: Record<string, unknown>;
        }) => {
          await order(data);
          const row = find(where);
          if (!row) throw new Error('round not found');
          return apply(row, data);
        },
      ),
      updateManyAndReturn: jest.fn(
        async ({
          where,
          data,
        }: {
          where: Record<string, unknown>;
          data: Record<string, unknown>;
        }) => {
          await order(data);
          const row = find(where);
          if (
            !row ||
            (where.updated_at !== undefined &&
              !timestampMatchesVersion(row.updated_at, where.updated_at))
          ) {
            return [];
          }
          return [apply(row, data)];
        },
      ),
      create: jest.fn(),
    };
    const prisma = { security_rounds: rounds } as unknown as PrismaService;
    return {
      prisma,
      rows,
      tenantRow: () => rows[0],
      otherRow: () => rows[1],
    };
  }

  const dto = (
    checkpoint: string,
    notes: string,
    base: Date,
  ): SyncPushSecurityRoundDto =>
    ({
      id: ROUND,
      checkpoint,
      status: 'issue',
      notes,
      _base_updated_at: base.toISOString(),
    }) as SyncPushSecurityRoundDto;

  const run = (
    prisma: PrismaService,
    checkpoint: string,
    notes: string,
    base: Date,
  ) =>
    upsertSecurityRound(
      prisma,
      { log: jest.fn() } as unknown as AuditService,
      dto(checkpoint, notes, base),
      USER,
      TENANT,
      ['security'],
      // A tenant-wide security row: the campus scope check passes, so these
      // cases isolate the edit rule.
      { tenantWide: true, organizationIds: [] },
    );

  // No direct route edits a patrol round (POST /security-ops/rounds answers an
  // existing id unchanged; there is no PATCH): every edit is refused, so a
  // race between two editors can no longer overwrite anything (feature 33
  // FR-012, "a replay never overwrites a later correction").
  it('refuses both concurrent edits after both read T and leaves the round unchanged', async () => {
    const db = statefulPrisma(true);

    const [writerA, writerB] = await Promise.allSettled([
      run(db.prisma, 'WRITER-A-CHECKPOINT', 'WRITER-A-CORRECTION-NOTES', BASE),
      run(db.prisma, 'WRITER-B-CHECKPOINT', 'WRITER-B-CORRECTION-NOTES', BASE),
    ]);

    expect(writerA).toMatchObject({
      status: 'rejected',
      reason: { code: ErrorCode.OPERATION_NOT_PERMITTED },
    });
    expect(writerB).toMatchObject({
      status: 'rejected',
      reason: { code: ErrorCode.OPERATION_NOT_PERMITTED },
    });
    expect(db.tenantRow()).toMatchObject({
      checkpoint: 'ORIGINAL-CHECKPOINT',
      notes: 'ORIGINAL-NOTES',
      status: 'clear',
    });
    expect(db.otherRow()).toMatchObject({
      checkpoint: 'OTHER-TENANT-CHECKPOINT',
      notes: 'OTHER-TENANT-NOTES',
      status: 'clear',
    });
    expect(db.rows).toHaveLength(2);
  });

  it('refuses an ordinary, a sequential and a refreshed edit; a create-shaped replay answers the stored round', async () => {
    const db = statefulPrisma();

    await expect(
      run(db.prisma, 'WRITER-A-CHECKPOINT', 'WRITER-A-CORRECTION-NOTES', BASE),
    ).rejects.toMatchObject({ code: ErrorCode.OPERATION_NOT_PERMITTED });
    await expect(
      run(
        db.prisma,
        'SEQUENTIAL-CHECKPOINT',
        'SEQUENTIAL-CORRECTION-NOTES',
        new Date(BASE.getTime() + 1),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.OPERATION_NOT_PERMITTED });
    expect(db.tenantRow()).toMatchObject({
      checkpoint: 'ORIGINAL-CHECKPOINT',
      notes: 'ORIGINAL-NOTES',
    });

    const push = (checkpoint: string, notes: string) =>
      upsertSecurityRound(
        db.prisma,
        { log: jest.fn() } as never,
        { id: ROUND, checkpoint, notes } as SyncPushSecurityRoundDto,
        USER,
        TENANT,
        ['security'],
        { tenantWide: true, organizationIds: [] },
      );
    // Feature 57 FR-032: different content without a base is a conflict.
    await expect(
      push('RETRIED-CHECKPOINT', 'ORIGINAL-NOTES'),
    ).rejects.toMatchObject({ code: ErrorCode.SYNC_CONFLICT });
    await expect(
      push('ORIGINAL-CHECKPOINT', 'ORIGINAL-NOTES'),
    ).resolves.toEqual({
      success: true,
      id: ROUND,
      server_updated_at: BASE.toISOString(),
      created: false,
    });
    expect(db.tenantRow().checkpoint).toBe('ORIGINAL-CHECKPOINT');
    expect(db.otherRow().checkpoint).toBe('OTHER-TENANT-CHECKPOINT');
    expect(db.rows).toHaveLength(2);
  });
});
