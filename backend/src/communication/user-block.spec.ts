import {
  fakeCommIntents,
  nextIntent,
} from './comm-mutation-intent.spec-helper';
import { ConflictException, ForbiddenException } from '@nestjs/common';
import { UserBlockService } from './user-block.service';
import { UserBlockController } from './user-block.controller';
import {
  blockDigest,
  resolveBlockSuppression,
} from './user-block-rules.helper';

/**
 * features/feature-09 FR-001 (BP-COMMS-BLOCK-001, BP-COMMS-BLOCK-AC-001). A
 * participant blocks and lifts their own block inside one tenant; a block in either
 * direction refuses a send before any message is written; a lift cannot touch
 * another user's block.
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const OTHER_TENANT = '22222222-2222-4222-8222-222222222222';
const ALICE = '33333333-3333-4333-8333-333333333333';
const BOB = '44444444-4444-4444-8444-444444444444';
const CAROL = '55555555-5555-4555-8555-555555555555';
const BLOCK_INTENT = '7c3d4e5f-6071-4182-9a93-a4b5c6d7e8f9';
const OTHER_INTENT = '9e5f6071-8293-44a5-8bb5-c6d7e8f9012b';
const BLOCK_ID = '8d4e5f60-7182-4293-8aa4-b5c6d7e8f90a';

type Where = Record<string, unknown>;
interface Row {
  id: string;
  tenant_id: string;
  blocker_id: string;
  blockee_id: string;
  state: string;
  version: number;
  intent_id: string;
  request_digest: string;
  actor_id: string;
  updated_at: Date;
}

function matches(row: Row, where: Where): boolean {
  return Object.entries(where).every(([key, value]) => {
    if (key === 'OR') {
      return (value as Where[]).some((clause) => matches(row, clause));
    }
    const actual = row[key as keyof Row];
    if (value && typeof value === 'object' && !(value instanceof Date)) {
      const op = value as Record<string, unknown>;
      if ('in' in op) return (op.in as unknown[]).includes(actual);
    }
    return actual === value;
  });
}

function harness(seed: Row[] = [], options: { targetInTenant?: boolean } = {}) {
  const rows: Row[] = [...seed];
  const audit = jest.fn(async () => ({}));
  const comm = {
    findFirst: jest.fn(
      async (args: { where: Where }) =>
        rows.find((row) => matches(row, args.where)) ?? null,
    ),
    create: jest.fn(async (args: { data: Record<string, unknown> }) => {
      const active = rows.find(
        (row) =>
          row.state === 'active' &&
          row.tenant_id === args.data.tenant_id &&
          row.blocker_id === args.data.blocker_id &&
          row.blockee_id === args.data.blockee_id,
      );
      if (active && args.data.state === 'active') {
        throw Object.assign(new Error('unique'), { code: 'P2002' });
      }
      const row: Row = {
        id: BLOCK_ID,
        updated_at: new Date('2026-11-10T15:00:00Z'),
        ...(args.data as Omit<Row, 'id' | 'updated_at'>),
        version: (args.data.version as number) ?? 1,
      };
      rows.push(row);
      return row;
    }),
    updateMany: jest.fn(
      async (args: { where: Where; data: Record<string, unknown> }) => {
        const target = rows.find((row) => matches(row, args.where));
        if (!target) return { count: 0 };
        target.state = args.data.state as string;
        target.version += 1;
        return { count: 1 };
      },
    ),
  };
  const tx = {
    $executeRaw: jest.fn(async () => 1),
    comm_user_blocks: comm,
    audit_logs: { create: audit },
    comm_mutation_intents: fakeCommIntents(),
  };
  const prisma = {
    $transaction: jest.fn(async (fn: (client: typeof tx) => unknown) => fn(tx)),
    comm_user_blocks: comm,
    profiles: {
      findFirst: jest.fn(async () =>
        options.targetInTenant === false ? null : { id: BOB },
      ),
    },
    audit_logs: { create: audit },
  };
  const service = new UserBlockService(prisma as never, {
    // FR-024: these cases exercise the checks that follow a granted capability.
    isGranted: () => Promise.resolve(true),
  });
  return { service, prisma, rows, comm, audit };
}

const activeRow = (overrides: Partial<Row> = {}): Row => ({
  id: BLOCK_ID,
  tenant_id: TENANT,
  blocker_id: ALICE,
  blockee_id: BOB,
  state: 'active',
  version: 1,
  intent_id: BLOCK_INTENT,
  request_digest: blockDigest(BOB),
  actor_id: ALICE,
  updated_at: new Date('2026-11-10T15:00:00Z'),
  ...overrides,
});

describe('BP-COMMS-BLOCK-AC-001: a participant blocks and lifts only their own block', () => {
  it('records the block for the server-derived caller with its audit row in the same transaction', async () => {
    const { service, rows, audit } = harness();

    const created = await service.block(TENANT, ALICE, {
      intent_id: BLOCK_INTENT,
      blockee_id: BOB,
    });

    expect(created).toMatchObject({
      blocker_id: ALICE,
      blockee_id: BOB,
      state: 'active',
      version: 1,
    });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ tenant_id: TENANT, actor_id: ALICE });
    expect(audit).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'CREATE',
          resource_type: 'comm_user_block',
          tenant_id: TENANT,
        }),
      }),
    );
  });

  it('ignores a blocker_id smuggled into the body and records the session caller', async () => {
    const { service, comm } = harness();

    await service.block(TENANT, ALICE, {
      intent_id: BLOCK_INTENT,
      blockee_id: BOB,
      blocker_id: CAROL,
    } as never);

    expect(comm.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ blocker_id: ALICE }),
      }),
    );
  });

  it('replays the same intent without a second block, and refuses a reused intent from another caller', async () => {
    const { service, rows } = harness([activeRow()]);

    const replay = await service.block(TENANT, ALICE, {
      intent_id: BLOCK_INTENT,
      blockee_id: BOB,
    });
    expect(replay.id).toBe(BLOCK_ID);
    expect(rows).toHaveLength(1);

    await expect(
      service.block(TENANT, CAROL, {
        intent_id: BLOCK_INTENT,
        blockee_id: BOB,
      }),
    ).rejects.toThrow('USER_BLOCK_INTENT_REUSED');
  });

  it('refuses a self-block and a target outside the tenant before writing anything', async () => {
    const self = harness();
    await expect(
      self.service.block(TENANT, ALICE, {
        intent_id: OTHER_INTENT,
        blockee_id: ALICE,
      }),
    ).rejects.toThrow('USER_BLOCK_SELF_REFUSED');
    expect(self.comm.create).not.toHaveBeenCalled();

    const outside = harness([], { targetInTenant: false });
    await expect(
      outside.service.block(OTHER_TENANT, ALICE, {
        intent_id: OTHER_INTENT,
        blockee_id: BOB,
      }),
    ).rejects.toThrow('USER_BLOCK_TARGET_UNAVAILABLE');
    expect(outside.comm.create).not.toHaveBeenCalled();
  });

  it('returns the existing active block for the pair instead of inserting a second', async () => {
    const { service, rows } = harness([activeRow({ intent_id: OTHER_INTENT })]);

    const again = await service.block(TENANT, ALICE, {
      intent_id: BLOCK_INTENT,
      blockee_id: BOB,
    });
    expect(again.id).toBe(BLOCK_ID);
    expect(rows.filter((row) => row.state === 'active')).toHaveLength(1);
  });

  it('turns a racing insert that loses the partial unique index into a conflict', async () => {
    const { service, comm } = harness();
    // The pre-check sees no active block, but another request inserts one first.
    comm.findFirst.mockResolvedValue(null);
    comm.create.mockRejectedValueOnce(
      Object.assign(new Error('unique'), { code: 'P2002' }),
    );

    await expect(
      service.block(TENANT, ALICE, {
        intent_id: BLOCK_INTENT,
        blockee_id: BOB,
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('lifts only the caller’s own block, by compare-and-set on version', async () => {
    const { service, rows, audit } = harness([activeRow()]);

    const lifted = await service.lift(TENANT, ALICE, BLOCK_ID, {
      intent_id: nextIntent(),
      base_version: 1,
    });

    expect(lifted).toMatchObject({ state: 'lifted', version: 2 });
    expect(rows[0].state).toBe('lifted');
    expect(audit).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: 'UPDATE' }),
      }),
    );
  });

  it('refuses a lift by anyone but the blocker, without revealing the block', async () => {
    const { service, rows } = harness([activeRow()]);

    await expect(
      service.lift(TENANT, BOB, BLOCK_ID, {
        intent_id: nextIntent(),
        base_version: 1,
      }),
    ).rejects.toThrow('USER_BLOCK_NOT_FOUND');
    expect(rows[0].state).toBe('active');
  });

  it('refuses a stale lift and a lift of a block that is not active', async () => {
    const stale = harness([activeRow({ version: 3 })]);
    await expect(
      stale.service.lift(TENANT, ALICE, BLOCK_ID, {
        intent_id: nextIntent(),
        base_version: 1,
      }),
    ).rejects.toThrow(ConflictException);
    expect(stale.rows[0].state).toBe('active');

    const lifted = harness([activeRow({ state: 'lifted' })]);
    await expect(
      lifted.service.lift(TENANT, ALICE, BLOCK_ID, {
        intent_id: nextIntent(),
        base_version: 1,
      }),
    ).rejects.toThrow('USER_BLOCK_NOT_ACTIVE');
  });
});

describe('FR-001 BP-COMMS-BLOCK-AC-001: a block suppresses delivery per recipient and refuses only when nobody is left', () => {
  function sendHarness(rows: Row[]) {
    const findMany = jest.fn(async (args: { where: Where; take?: number }) =>
      rows.filter((row) => matches(row, args.where)).slice(0, args.take),
    );
    return { prisma: { comm_user_blocks: { findMany } }, findMany };
  }

  it('refuses a direct send when the sender blocks the only recipient', async () => {
    const { prisma } = sendHarness([
      activeRow({ blocker_id: ALICE, blockee_id: BOB }),
    ]);

    await expect(
      resolveBlockSuppression(prisma as never, TENANT, ALICE, [BOB]),
    ).rejects.toThrow(ForbiddenException);
  });

  it('refuses a direct send when the only recipient blocks the sender', async () => {
    const { prisma } = sendHarness([
      activeRow({ blocker_id: BOB, blockee_id: ALICE }),
    ]);

    await expect(
      resolveBlockSuppression(prisma as never, TENANT, ALICE, [BOB]),
    ).rejects.toThrow('MESSAGE_RECIPIENT_UNAVAILABLE');
  });

  it('suppresses only the blocking recipient of a group and keeps every other member deliverable', async () => {
    const { prisma } = sendHarness([
      activeRow({ blocker_id: BOB, blockee_id: ALICE }),
    ]);

    const suppressed = await resolveBlockSuppression(
      prisma as never,
      TENANT,
      ALICE,
      [BOB, CAROL],
    );

    expect([...suppressed]).toEqual([BOB]);
  });

  it('suppresses a recipient the sender blocked, and refuses when every member is suppressed', async () => {
    const one = sendHarness([
      activeRow({ blocker_id: ALICE, blockee_id: CAROL }),
    ]);
    const suppressed = await resolveBlockSuppression(
      one.prisma as never,
      TENANT,
      ALICE,
      [BOB, CAROL],
    );
    expect([...suppressed]).toEqual([CAROL]);

    const all = sendHarness([
      activeRow({ blocker_id: ALICE, blockee_id: BOB }),
      activeRow({ blocker_id: CAROL, blockee_id: ALICE }),
    ]);
    await expect(
      resolveBlockSuppression(all.prisma as never, TENANT, ALICE, [BOB, CAROL]),
    ).rejects.toThrow('MESSAGE_RECIPIENT_UNAVAILABLE');
  });

  it('admits a send once the block is lifted, and skips the lookup with no recipients', async () => {
    const lifted = sendHarness([activeRow({ state: 'lifted' })]);
    await expect(
      resolveBlockSuppression(lifted.prisma as never, TENANT, ALICE, [BOB]),
    ).resolves.toEqual(new Set());

    const none = sendHarness([]);
    await resolveBlockSuppression(none.prisma as never, TENANT, ALICE, []);
    expect(none.findMany).not.toHaveBeenCalled();
  });

  it('scopes the send check to the tenant', async () => {
    const { prisma, findMany } = sendHarness([]);
    await resolveBlockSuppression(prisma as never, TENANT, ALICE, [BOB]);
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: TENANT, state: 'active' }),
      }),
    );
  });
});

describe('BP-COMMS-BLOCK-001: the controller takes the blocker from the session, not the body', () => {
  it('passes the session tenant and subject to the service and ignores any body identity', async () => {
    const service = { block: jest.fn(async () => ({ id: BLOCK_ID })) };
    const controller = new UserBlockController(
      service as never,
      { requestSchoolId: () => Promise.resolve(null) } as never,
    );
    const req = { user: { sub: ALICE, tenant_id: TENANT } };

    await controller.block(
      {
        intent_id: BLOCK_INTENT,
        blockee_id: BOB,
        blocker_id: CAROL,
      } as never,
      req as never,
    );

    expect(service.block).toHaveBeenCalledWith(
      TENANT,
      ALICE,
      expect.anything(),
      { schoolId: null, sessionId: null },
    );
  });

  it('fails closed when the session carries no tenant', () => {
    const service = { lift: jest.fn() };
    const controller = new UserBlockController(
      service as never,
      { requestSchoolId: () => Promise.resolve(null) } as never,
    );

    expect(() =>
      controller.lift(BLOCK_ID, { base_version: 1 }, {
        user: { sub: ALICE },
      } as never),
    ).toThrow();
    expect(service.lift).not.toHaveBeenCalled();
  });
});
