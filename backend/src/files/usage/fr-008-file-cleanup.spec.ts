/**
 * FR-008 / BP-FILE-CLEANUP-001 behaviour: reconcile and purge one abandoned,
 * rejected or expired object under retention and legal hold, without false
 * purges or deleting another object.
 */
import { Prisma } from '@prisma/client';
import { ErrorCode } from '../../common/errors/error-codes';
import { FilesCleanupService } from './files-cleanup.service';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const OBJECT = '44444444-4444-4444-8444-444444444444';
const SUM = 'd'.repeat(64);
const PATH = `${TENANT}/${ORG}/assignment_submission/${OBJECT}`;

interface Opts {
  enabled?: boolean;
  candidate?: Record<string, unknown> | null;
  claimError?: unknown;
  priorPurge?: boolean;
  lockedState?: string;
  hold?: boolean;
  legalHoldFlag?: boolean;
  reference?: boolean;
  removeError?: boolean;
  removeThrows?: boolean;
  stillListedAfter?: boolean;
  finalClaimCount?: number;
  shared?: boolean;
  movedCount?: number;
  txThrows?: boolean;
}

function setup(o: Opts = {}) {
  const candidate =
    o.candidate === undefined
      ? {
          id: OBJECT,
          tenant_id: TENANT,
          organization_id: ORG,
          state: 'EXPIRED',
          server_path: PATH,
          purpose: 'assignment_submission',
          checksum: SUM,
        }
      : o.candidate;
  const closeCalls: unknown[] = [];
  const attemptsUpdate = jest
    .fn()
    .mockImplementation((args: { data: { outcome: string } }) => {
      closeCalls.push(args.data.outcome);
      const isFinal =
        args.data.outcome === 'PURGED' ||
        args.data.outcome === 'PURGED_ALREADY_ABSENT';
      return Promise.resolve({ count: isFinal ? (o.finalClaimCount ?? 1) : 1 });
    });
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([
      {
        state: o.lockedState ?? 'EXPIRED',
        checksum: SUM,
        server_path: PATH,
        legal_hold: o.legalHoldFlag ?? false,
      },
    ]),
    evidence_holds: {
      findFirst: jest.fn().mockResolvedValue(o.hold ? { id: 'h' } : null),
    },
    file_attachments: {
      findFirst: jest.fn().mockResolvedValue(o.reference ? { id: 'a' } : null),
    },
    file_objects: {
      updateMany: jest.fn().mockResolvedValue({ count: o.movedCount ?? 1 }),
    },
    file_cleanup_attempts: { updateMany: attemptsUpdate },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma = {
    $executeRaw: jest.fn().mockResolvedValue(0),
    $queryRaw: jest.fn().mockResolvedValue(candidate ? [candidate] : []),
    file_cleanup_attempts: {
      create: o.claimError
        ? jest.fn().mockRejectedValue(o.claimError)
        : jest.fn().mockResolvedValue({ id: 'attempt-1' }),
      findFirst: jest
        .fn()
        .mockResolvedValue(o.priorPurge ? { id: 'old' } : null),
      updateMany: attemptsUpdate,
    },
    file_objects: {
      findFirst: jest.fn().mockResolvedValue(o.shared ? { id: 'other' } : null),
    },
    $transaction: jest
      .fn()
      .mockImplementation(async (fn: (t: typeof tx) => unknown) => {
        if (o.txThrows) throw new Error('tx down');
        return fn(tx);
      }),
  };
  let listed = true;
  const bucket = {
    list: jest.fn().mockImplementation(() =>
      Promise.resolve({
        data: listed ? [{ name: OBJECT }] : [],
        error: null,
      }),
    ),
    remove: jest.fn().mockImplementation(() => {
      if (o.removeThrows) return Promise.reject(new Error('socket hang up'));
      if (o.removeError) return Promise.resolve({ error: { message: 'boom' } });
      listed = o.stillListedAfter ?? false;
      return Promise.resolve({ data: [{ name: OBJECT }], error: null });
    }),
  };
  const supabase = {
    getClient: () => ({ storage: { from: jest.fn().mockReturnValue(bucket) } }),
  };
  const service = new FilesCleanupService(prisma as never, supabase as never, {
    attach: false,
    read: false,
    cleanup: o.enabled ?? true,
  });
  return { service, prisma, tx, bucket, closeCalls, attemptsUpdate };
}

describe('feature 15 BP-FILE-CLEANUP-001 FR-008 durable file cleanup', () => {
  it('is denied before any recovery, selection or claim while disabled (OWNER-FILE-001)', async () => {
    const { service, prisma } = setup({ enabled: false });
    await expect(service.runOnce()).rejects.toMatchObject({
      code: ErrorCode.RELEASE_OPERATION_DISABLED,
    });
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
    expect(prisma.file_cleanup_attempts.create).not.toHaveBeenCalled();
  });

  it('reports NOTHING_DUE when no object is due', async () => {
    const res = await setup({ candidate: null }).service.runOnce();
    expect(res).toMatchObject({ reconciled: 0, outcome: 'NOTHING_DUE' });
  });

  it('a duplicate worker loses the claim CAS and touches nothing', async () => {
    const dup = new Prisma.PrismaClientKnownRequestError('dup', {
      code: 'P2002',
      clientVersion: 'test',
    });
    const { service, bucket } = setup({ claimError: dup });
    expect((await service.runOnce()).outcome).toBe('CLAIM_LOST');
    expect(bucket.remove).not.toHaveBeenCalled();
  });

  it.each([
    ['an active reference', { reference: true }, 'BLOCKED_REFERENCE'],
    ['an evidence hold', { hold: true }, 'BLOCKED_HOLD'],
    ['the legal_hold flag', { legalHoldFlag: true }, 'BLOCKED_HOLD'],
  ])('%s denies purge and keeps the bytes', async (_l, opts, outcome) => {
    const { service, bucket, tx } = setup(opts as Opts);
    expect((await service.runOnce()).outcome).toBe(outcome);
    expect(bucket.remove).not.toHaveBeenCalled();
    expect(tx.file_objects.updateMany).not.toHaveBeenCalled();
  });

  it.each([
    ['provider failure', { removeError: true }, 'PROVIDER_FAILED'],
    ['lost provider response', { removeThrows: true }, 'INDETERMINATE'],
    [
      'provider says ok but the object is still listed',
      { stillListedAfter: true },
      'PROVIDER_FAILED',
    ],
  ])(
    '%s never reports a purge and keeps the row',
    async (_l, opts, outcome) => {
      const { service, tx } = setup(opts as Opts);
      const res = await service.runOnce();
      expect(res.outcome).toBe(outcome);
      expect(tx.file_objects.updateMany).not.toHaveBeenCalled();
    },
  );

  it('an object certified purged before that reappears (restore) is parked, not re-purged', async () => {
    const { service, bucket } = setup({ priorPurge: true });
    expect((await service.runOnce()).outcome).toBe('RESTORE_REVIEW');
    expect(bucket.remove).not.toHaveBeenCalled();
  });

  it("a stored key that is not exactly this object's server key is never removed", async () => {
    const { service, bucket } = setup({
      candidate: {
        id: OBJECT,
        tenant_id: TENANT,
        organization_id: ORG,
        state: 'REJECTED',
        server_path: `${TENANT}/${ORG}/assignment_submission/other-object`,
        purpose: 'assignment_submission',
        checksum: SUM,
      },
    });
    expect((await service.runOnce()).outcome).toBe('UNSAFE_PATH');
    expect(bucket.remove).not.toHaveBeenCalled();
  });

  it('purges exactly one object, CAS-moves it to PURGED in scope, and audits', async () => {
    const { service, bucket, tx } = setup();
    const res = await service.runOnce();
    expect(res).toMatchObject({
      reconciled: 1,
      outcome: 'PURGED',
      object_id: OBJECT,
    });
    expect(bucket.remove).toHaveBeenCalledWith([PATH]);
    expect(tx.file_objects.updateMany.mock.calls[0][0]).toMatchObject({
      where: {
        id: OBJECT,
        tenant_id: TENANT,
        organization_id: ORG,
        state: 'EXPIRED',
        checksum: SUM,
      },
      data: { state: 'PURGED' },
    });
    expect(tx.audit_logs.create).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(res)).not.toContain(PATH);
  });

  it('closes the claim only inside the claimed object tenant and school (INV-TENANCY-001)', async () => {
    const { service, attemptsUpdate } = setup();
    await service.runOnce();
    expect(attemptsUpdate).toHaveBeenCalled();
    for (const [args] of attemptsUpdate.mock.calls) {
      expect(args.where).toMatchObject({
        id: 'attempt-1',
        tenant_id: TENANT,
        organization_id: ORG,
        outcome: 'CLAIMED',
      });
    }
  });

  it('a claim recovered by another worker before finalize yields INDETERMINATE, not PURGED', async () => {
    const { service } = setup({ finalClaimCount: 0 });
    expect((await service.runOnce()).outcome).toBe('INDETERMINATE');
  });
});

describe('feature 15 BP-FILE-CLEANUP-001 FR-008 cleanup edge outcomes', () => {
  it('a key shared with another live object is parked for review and never removed', async () => {
    const { service, bucket } = setup({ shared: true });
    expect((await service.runOnce()).outcome).toBe('SHARED_PATH');
    expect(bucket.remove).not.toHaveBeenCalled();
  });

  it('an object whose state changed under the row lock is closed STATE_CHANGED with no retry delay', async () => {
    const { service, bucket, closeCalls } = setup({ lockedState: 'PURGED' });
    expect((await service.runOnce()).outcome).toBe('STATE_CHANGED');
    expect(bucket.remove).not.toHaveBeenCalled();
    expect(closeCalls).toEqual(['STATE_CHANGED']);
  });

  it('an unexpected failure during reconciliation closes the claim INDETERMINATE', async () => {
    const { service, bucket, closeCalls } = setup({ txThrows: true });
    expect((await service.runOnce()).outcome).toBe('INDETERMINATE');
    expect(closeCalls).toEqual(['INDETERMINATE']);
    expect(bucket.remove).not.toHaveBeenCalled();
  });

  it('a PURGED CAS miss after removal rolls back to INDETERMINATE, never PURGED', async () => {
    const { service, closeCalls, tx } = setup({ movedCount: 0 });
    expect((await service.runOnce()).outcome).toBe('INDETERMINATE');
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
    expect(closeCalls).toEqual(['INDETERMINATE']);
  });

  it('a non-unique claim error propagates instead of reading as a lost claim', async () => {
    const boom = new Error('db down');
    const { service } = setup({ claimError: boom });
    await expect(service.runOnce()).rejects.toBe(boom);
  });
});
