/**
 * Feature 36 FR-015 (BP-SCHOOL-MOVE-001, BP-SCHOOL-MOVE-AC-001): a leaf moves
 * only within its tenant topology with current source AND destination
 * authority; cross-tenant and source-only moves are refused; history stays
 * attributable; a partial reparent is never exposed as complete; a replay
 * returns the same move.
 */
import { ForbiddenException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { SchoolMoveService } from './school-move.service';

const TENANT = '11111111-1111-4111-8111-111111111111';
const OTHER_TENANT = '99999999-9999-4999-8999-999999999999';
const ROOT_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ROOT_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const FOREIGN_ROOT = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const LEAF = '55555555-5555-4555-8555-555555555555';
const ACTOR = '22222222-2222-4222-8222-222222222222';
const fullScope = {
  tenantWide: false,
  organizationIds: [LEAF, ROOT_A, ROOT_B],
};

function makeMoveDb(opts: { failAudit?: boolean; profiles?: number } = {}) {
  const orgs = new Map<string, any>([
    [
      ROOT_A,
      {
        id: ROOT_A,
        tenant_id: TENANT,
        type: 'group',
        parent_organization_id: null,
      },
    ],
    [
      ROOT_B,
      {
        id: ROOT_B,
        tenant_id: TENANT,
        type: 'group',
        parent_organization_id: null,
      },
    ],
    [
      LEAF,
      {
        id: LEAF,
        tenant_id: TENANT,
        type: 'school',
        parent_organization_id: ROOT_A,
      },
    ],
    [
      FOREIGN_ROOT,
      {
        id: FOREIGN_ROOT,
        tenant_id: OTHER_TENANT,
        type: 'group',
        parent_organization_id: null,
      },
    ],
  ]);
  const moves: any[] = [];
  const audits: any[] = [];
  const build = (staged: Map<string, any>, stagedMoves: any[]) => ({
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'owner' }]),
    $executeRaw: jest.fn(() => Promise.resolve(1)),
    organizations: {
      findFirst: jest.fn(({ where }) => {
        const row = staged.get(where.id);
        return Promise.resolve(
          row && row.tenant_id === where.tenant_id
            ? {
                id: row.id,
                type: row.type,
                parent_organization_id: row.parent_organization_id,
              }
            : null,
        );
      }),
      updateMany: jest.fn(({ where, data }) => {
        const row = staged.get(where.id);
        if (!row || row.tenant_id !== where.tenant_id)
          return Promise.resolve({ count: 0 });
        if (row.parent_organization_id !== where.parent_organization_id)
          return Promise.resolve({ count: 0 });
        if (row.type === where.NOT.type) return Promise.resolve({ count: 0 });
        staged.set(row.id, {
          ...row,
          parent_organization_id: data.parent_organization_id,
        });
        return Promise.resolve({ count: 1 });
      }),
    },
    schools: {
      count: jest.fn(({ where }) =>
        Promise.resolve(
          where.organization_id === LEAF && where.tenant_id === TENANT
            ? (opts.profiles ?? 1)
            : 0,
        ),
      ),
    },
    school_moves: {
      findUnique: jest.fn(({ where }) =>
        Promise.resolve(
          stagedMoves.find(
            (m) =>
              m.tenant_id === where.tenant_id_intent_id.tenant_id &&
              m.intent_id === where.tenant_id_intent_id.intent_id,
          ) ?? null,
        ),
      ),
      create: jest.fn(({ data }) => {
        const row = {
          id: `move-${stagedMoves.length + 1}`,
          created_at: new Date(),
          ...data,
        };
        stagedMoves.push(row);
        return Promise.resolve(row);
      }),
    },
    audit_logs: {
      create: jest.fn(({ data }) => {
        if (opts.failAudit)
          return Promise.reject(new Error('audit write failed'));
        audits.push(data);
        return Promise.resolve(data);
      }),
    },
  });
  // Transaction semantics: work runs on a staged copy committed only on success.
  const prisma: any = {
    $transaction: async (fn: any) => {
      const staged = new Map([...orgs].map(([k, v]) => [k, { ...v }]));
      const stagedMoves = [...moves];
      const result = await fn(build(staged, stagedMoves));
      for (const [k, v] of staged) orgs.set(k, v);
      moves.splice(0, moves.length, ...stagedMoves);
      return result;
    },
  };
  return { prisma, orgs, moves, audits };
}

const dto = (over: Record<string, unknown> = {}) => ({
  destination_parent_id: ROOT_B,
  expected_parent_id: ROOT_A,
  reason: 'Regional regrouping',
  intent_id: 'move-1',
  ...over,
});

describe('FR-015 school move within the tenant topology', () => {
  it('BP-SCHOOL-MOVE-001 FR-015: reparents the leaf atomically and appends one attributable move fact', async () => {
    const db = makeMoveDb();
    const move = await new SchoolMoveService(db.prisma).move(
      TENANT,
      LEAF,
      ACTOR,
      fullScope,
      dto(),
    );
    expect(move).toMatchObject({
      organization_id: LEAF,
      from_parent_id: ROOT_A,
      to_parent_id: ROOT_B,
      actor_id: ACTOR,
    });
    expect(db.orgs.get(LEAF).parent_organization_id).toBe(ROOT_B);
    expect(db.moves).toHaveLength(1);
    expect(db.audits[0]).toMatchObject({
      action: 'SCHOOL_MOVE',
      resource_id: LEAF,
      tenant_id: TENANT,
    });
  });

  it('BP-SCHOOL-MOVE-001 FR-015: a source-only grant is refused and nothing moves', async () => {
    const db = makeMoveDb();
    const sourceOnly = { tenantWide: false, organizationIds: [LEAF, ROOT_A] };
    await expect(
      new SchoolMoveService(db.prisma).move(
        TENANT,
        LEAF,
        ACTOR,
        sourceOnly,
        dto(),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(db.orgs.get(LEAF).parent_organization_id).toBe(ROOT_A);
    expect(db.moves).toHaveLength(0);
  });

  it('BP-SCHOOL-MOVE-001 FR-015: a destination-only grant is refused', async () => {
    const db = makeMoveDb();
    const destinationOnly = {
      tenantWide: false,
      organizationIds: [LEAF, ROOT_B],
    };
    await expect(
      new SchoolMoveService(db.prisma).move(
        TENANT,
        LEAF,
        ACTOR,
        destinationOnly,
        dto(),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(db.moves).toHaveLength(0);
  });

  it('BP-SCHOOL-MOVE-001 FR-015: a cross-tenant destination is not found, even for a tenant-wide actor', async () => {
    const db = makeMoveDb();
    await expect(
      new SchoolMoveService(db.prisma).move(
        TENANT,
        LEAF,
        ACTOR,
        { tenantWide: true, organizationIds: [] },
        dto({ destination_parent_id: FOREIGN_ROOT }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
    expect(db.orgs.get(LEAF).parent_organization_id).toBe(ROOT_A);
  });

  it('BP-SCHOOL-MOVE-001 FR-015: a leaf of another tenant is not found', async () => {
    const db = makeMoveDb();
    await expect(
      new SchoolMoveService(db.prisma).move(
        OTHER_TENANT,
        LEAF,
        ACTOR,
        fullScope,
        dto(),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
  });

  it('BP-SCHOOL-MOVE-001 FR-015: a destination that is not a group root is refused (no nesting by implication)', async () => {
    const db = makeMoveDb();
    await expect(
      new SchoolMoveService(db.prisma).move(
        TENANT,
        LEAF,
        ACTOR,
        fullScope,
        dto({ destination_parent_id: LEAF }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.SCHOOL_MOVE_TOPOLOGY_INVALID });
  });

  it('BP-SCHOOL-MOVE-001 FR-015: moving to the current parent is refused as a topology no-op', async () => {
    const db = makeMoveDb();
    await expect(
      new SchoolMoveService(db.prisma).move(
        TENANT,
        LEAF,
        ACTOR,
        fullScope,
        dto({ destination_parent_id: ROOT_A }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.SCHOOL_MOVE_TOPOLOGY_INVALID });
  });

  it('BP-SCHOOL-MOVE-001 FR-015: a stale expected parent is a conflict, not a silent overwrite', async () => {
    const db = makeMoveDb();
    await expect(
      new SchoolMoveService(db.prisma).move(
        TENANT,
        LEAF,
        ACTOR,
        fullScope,
        dto({ expected_parent_id: ROOT_B }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.SCHOOL_MOVE_CONFLICT });
    expect(db.orgs.get(LEAF).parent_organization_id).toBe(ROOT_A);
  });

  it('BP-SCHOOL-MOVE-001 FR-015: two racing moves of one leaf yield exactly one move', async () => {
    const db = makeMoveDb();
    const svc = new SchoolMoveService(db.prisma);
    await svc.move(TENANT, LEAF, ACTOR, fullScope, dto());
    // The loser observed ROOT_A before the winner committed.
    await expect(
      svc.move(
        TENANT,
        LEAF,
        ACTOR,
        fullScope,
        dto({ intent_id: 'move-2', destination_parent_id: ROOT_A }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.SCHOOL_MOVE_CONFLICT });
    expect(db.moves).toHaveLength(1);
  });

  it('BP-SCHOOL-MOVE-001 FR-015: an unpaired leaf is refused so no orphan topology moves', async () => {
    const db = makeMoveDb({ profiles: 0 });
    await expect(
      new SchoolMoveService(db.prisma).move(
        TENANT,
        LEAF,
        ACTOR,
        fullScope,
        dto(),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.SCHOOL_PAIR_CONFLICT });
    expect(db.orgs.get(LEAF).parent_organization_id).toBe(ROOT_A);
  });

  it('BP-SCHOOL-MOVE-001 FR-015: an interrupted move (audit write fails) exposes no partial reparent', async () => {
    const db = makeMoveDb({ failAudit: true });
    await expect(
      new SchoolMoveService(db.prisma).move(
        TENANT,
        LEAF,
        ACTOR,
        fullScope,
        dto(),
      ),
    ).rejects.toThrow('audit write failed');
    expect(db.orgs.get(LEAF).parent_organization_id).toBe(ROOT_A);
    expect(db.moves).toHaveLength(0);
  });

  it('BP-SCHOOL-MOVE-001 FR-015: replaying the same intent returns the same move; different content is refused', async () => {
    const db = makeMoveDb();
    const svc = new SchoolMoveService(db.prisma);
    const first = await svc.move(TENANT, LEAF, ACTOR, fullScope, dto());
    const again = await svc.move(TENANT, LEAF, ACTOR, fullScope, dto());
    expect(again.id).toBe(first.id);
    expect(db.moves).toHaveLength(1);
    await expect(
      svc.move(
        TENANT,
        LEAF,
        ACTOR,
        fullScope,
        dto({ reason: 'Different reason' }),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.LIFECYCLE_INTENT_CONFLICT,
    });
  });

  it('BP-SCHOOL-MOVE-001 FR-015: a group root cannot itself be moved', async () => {
    const db = makeMoveDb();
    await expect(
      new SchoolMoveService(db.prisma).move(
        TENANT,
        ROOT_A,
        ACTOR,
        { tenantWide: true, organizationIds: [] },
        dto({ expected_parent_id: ROOT_A }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.SCHOOL_MOVE_TOPOLOGY_INVALID });
  });

  it('BP-SCHOOL-MOVE-001 FR-015: a missing scope fails closed', async () => {
    const db = makeMoveDb();
    await expect(
      new SchoolMoveService(db.prisma).move(
        TENANT,
        LEAF,
        ACTOR,
        undefined,
        dto(),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.OPERATION_NOT_PERMITTED,
    });
  });
});
