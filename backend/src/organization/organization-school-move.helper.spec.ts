import { ForbiddenException } from '@nestjs/common';
import { DomainException, ErrorCode } from '../common/errors';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { moveSchoolLeaf } from './organization-school-move.helper';

/**
 * feature-36 FR-015 (BP-SCHOOL-MOVE-001). In-memory stand-in for the school and
 * organization tables. The FOR UPDATE lock is a mutex around each transaction and
 * a failed transaction restores its snapshot, which is the behaviour the real
 * transaction provides. Real-PostgreSQL proof is the migration's integration suite.
 *
 * Topology (tenant T1): G (group root) with children G2 (group) and A (school leaf
 * sA), plus B (school leaf sB) under G. Tenant T2: X (group) with leaf C (school sC).
 */
interface Org {
  id: string;
  tenant_id: string;
  parent_organization_id: string | null;
}
interface SchoolRow {
  id: string;
  tenant_id: string;
  organization_id: string;
}
interface MoveRow {
  tenant_id: string;
  organization_id: string;
  from_parent_organization_id: string | null;
  to_parent_organization_id: string;
  intent_id: string;
  actor_id: string | null;
}

const T1 = 'tenant-1';
const T2 = 'tenant-2';
const G = 'org-G';
const G2 = 'org-G2';
const G3 = 'org-G3';
const A = 'org-A';
const B = 'org-B';
const X = 'org-X';
const C = 'org-C';
const INTENT = 'intent-move-0001-abcdef';

type Where = Record<string, unknown>;

function matches<T extends object>(row: T, where: Where | undefined): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, value]) => {
    if (value === undefined) return true;
    const actual = (row as Record<string, unknown>)[key] ?? null;
    return actual === value;
  });
}

function makeFake(opts: { failMoveInsert?: boolean } = {}) {
  let orgs: Org[] = [
    { id: G, tenant_id: T1, parent_organization_id: null },
    { id: G2, tenant_id: T1, parent_organization_id: G },
    { id: G3, tenant_id: T1, parent_organization_id: A },
    { id: A, tenant_id: T1, parent_organization_id: G },
    { id: B, tenant_id: T1, parent_organization_id: G },
    { id: X, tenant_id: T2, parent_organization_id: null },
    { id: C, tenant_id: T2, parent_organization_id: X },
  ];
  let schools: SchoolRow[] = [
    { id: 'school-A', tenant_id: T1, organization_id: A },
    { id: 'school-B', tenant_id: T1, organization_id: B },
    { id: 'school-C', tenant_id: T2, organization_id: C },
  ];
  let moves: MoveRow[] = [];
  const writes = { orgUpdates: 0, moveInserts: 0 };
  let lock: Promise<void> = Promise.resolve();

  const tx = {
    organizations: {
      findFirst: ({ where }: { where: Where }) =>
        Promise.resolve(orgs.find((o) => matches(o, where)) ?? null),
      updateMany: ({
        where,
        data,
      }: {
        where: Where;
        data: { parent_organization_id: string };
      }) => {
        writes.orgUpdates += 1;
        const hit = orgs.filter((o) => matches(o, where));
        for (const o of hit)
          o.parent_organization_id = data.parent_organization_id;
        return Promise.resolve({ count: hit.length });
      },
    },
    schools: {
      findFirst: ({ where }: { where: Where }) =>
        Promise.resolve(schools.find((s) => matches(s, where)) ?? null),
    },
    school_moves: {
      findFirst: ({ where }: { where: Where }) =>
        Promise.resolve(moves.find((m) => matches(m, where)) ?? null),
      create: ({ data }: { data: MoveRow }) => {
        writes.moveInserts += 1;
        if (opts.failMoveInsert) {
          return Promise.reject(new Error('insert failed'));
        }
        moves.push({ ...data });
        return Promise.resolve(data);
      },
    },
    $queryRaw: () => Promise.resolve([{ id: 'locked' }]),
  };

  const prisma: PrismaService = Object.assign(
    Object.create(PrismaService.prototype),
    {
      $transaction: async (fn: (t: typeof tx) => Promise<unknown>) => {
        const previous = lock;
        let release: () => void = () => undefined;
        lock = new Promise<void>((resolve) => {
          release = resolve;
        });
        await previous;
        const snapshot = {
          orgs: orgs.map((o) => ({ ...o })),
          moves: moves.map((m) => ({ ...m })),
        };
        try {
          return await fn(tx);
        } catch (err) {
          orgs = snapshot.orgs;
          moves = snapshot.moves;
          throw err;
        } finally {
          release();
        }
      },
    },
  );

  return {
    prisma,
    writes,
    orgs: () => orgs,
    moves: () => moves,
    schools: () => schools,
  };
}

const sourceAndDestination: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [A, G2],
};
const sourceOnly: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [A],
};
const destinationOnly: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [G2],
};
const tenantWide: ActorOrganizationScope = {
  tenantWide: true,
  organizationIds: [],
};

function moveInput(
  overrides: Partial<{
    tenantId: string;
    organizationId: string;
    destinationOrganizationId: string;
    expectedParentOrganizationId: string | null;
    intentId: string;
    actorScope: ActorOrganizationScope;
  }> = {},
) {
  return {
    tenantId: T1,
    organizationId: A,
    destinationOrganizationId: G2,
    expectedParentOrganizationId: G,
    intentId: INTENT,
    actorId: 'actor-1',
    actorScope: sourceAndDestination,
    ...overrides,
  };
}

function parentOf(orgs: Org[], id: string): string | null | undefined {
  return orgs.find((o) => o.id === id)?.parent_organization_id;
}

async function codeOf(promise: Promise<unknown>): Promise<string | undefined> {
  try {
    await promise;
    return undefined;
  } catch (err) {
    return err instanceof DomainException ? err.code : undefined;
  }
}

describe('FR-015 BP-SCHOOL-MOVE-001 leaf school reparenting', () => {
  it('FR-015 moves a leaf under a same-tenant group in one transaction with an attributable move row', async () => {
    const fake = makeFake();
    const result = await moveSchoolLeaf(fake.prisma, moveInput());

    expect(result).toEqual({
      organizationId: A,
      fromParentOrganizationId: G,
      toParentOrganizationId: G2,
      replayed: false,
    });
    expect(parentOf(fake.orgs(), A)).toBe(G2);
    expect(fake.moves()).toEqual([
      expect.objectContaining({
        tenant_id: T1,
        organization_id: A,
        from_parent_organization_id: G,
        to_parent_organization_id: G2,
        intent_id: INTENT,
        actor_id: 'actor-1',
      }),
    ]);
    // The school profile keeps its identity and remains one profile per leaf.
    expect(fake.schools().filter((s) => s.organization_id === A)).toEqual([
      { id: 'school-A', tenant_id: T1, organization_id: A },
    ]);
  });

  it('FR-015 refuses a source-only grant with no write', async () => {
    const fake = makeFake();
    await expect(
      moveSchoolLeaf(fake.prisma, moveInput({ actorScope: sourceOnly })),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(parentOf(fake.orgs(), A)).toBe(G);
    expect(fake.writes.orgUpdates).toBe(0);
    expect(fake.moves()).toHaveLength(0);
  });

  it('FR-015 refuses a destination-only grant with no write', async () => {
    const fake = makeFake();
    await expect(
      moveSchoolLeaf(fake.prisma, moveInput({ actorScope: destinationOnly })),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(parentOf(fake.orgs(), A)).toBe(G);
    expect(fake.moves()).toHaveLength(0);
  });

  it('FR-015 allows a tenant-wide grant to move within its own tenant', async () => {
    const fake = makeFake();
    const result = await moveSchoolLeaf(
      fake.prisma,
      moveInput({ actorScope: tenantWide }),
    );
    expect(result?.toParentOrganizationId).toBe(G2);
  });

  it('FR-015 returns null for a destination in another tenant (404, no write)', async () => {
    const fake = makeFake();
    const result = await moveSchoolLeaf(
      fake.prisma,
      moveInput({ destinationOrganizationId: X, actorScope: tenantWide }),
    );
    expect(result).toBeNull();
    expect(parentOf(fake.orgs(), A)).toBe(G);
    expect(fake.moves()).toHaveLength(0);
  });

  it('FR-015 returns null for a leaf in another tenant (404, no write)', async () => {
    const fake = makeFake();
    const result = await moveSchoolLeaf(
      fake.prisma,
      moveInput({ tenantId: T1, organizationId: C, actorScope: tenantWide }),
    );
    expect(result).toBeNull();
    expect(parentOf(fake.orgs(), C)).toBe(X);
    expect(fake.moves()).toHaveLength(0);
  });

  it('FR-015 returns null when the moved organization is a group, not a school leaf', async () => {
    const fake = makeFake();
    const result = await moveSchoolLeaf(
      fake.prisma,
      moveInput({
        organizationId: G2,
        destinationOrganizationId: G3,
        expectedParentOrganizationId: G,
        actorScope: tenantWide,
      }),
    );
    expect(result).toBeNull();
    expect(parentOf(fake.orgs(), G2)).toBe(G);
  });

  it('FR-015 refuses a destination that is itself a school leaf', async () => {
    const fake = makeFake();
    const code = await codeOf(
      moveSchoolLeaf(
        fake.prisma,
        moveInput({
          destinationOrganizationId: B,
          actorScope: tenantWide,
        }),
      ),
    );
    expect(code).toBe(ErrorCode.SCHOOL_MOVE_DESTINATION_INVALID);
    expect(parentOf(fake.orgs(), A)).toBe(G);
    expect(fake.moves()).toHaveLength(0);
  });

  it('FR-015 refuses a self move and a move to the current parent', async () => {
    const fake = makeFake();
    expect(
      await codeOf(
        moveSchoolLeaf(
          fake.prisma,
          moveInput({ destinationOrganizationId: A, actorScope: tenantWide }),
        ),
      ),
    ).toBe(ErrorCode.SCHOOL_MOVE_DESTINATION_INVALID);
    expect(
      await codeOf(
        moveSchoolLeaf(
          fake.prisma,
          moveInput({ destinationOrganizationId: G, actorScope: tenantWide }),
        ),
      ),
    ).toBe(ErrorCode.SCHOOL_MOVE_DESTINATION_INVALID);
    expect(fake.moves()).toHaveLength(0);
  });

  it('FR-015 refuses a destination beneath the leaf (cycle)', async () => {
    const fake = makeFake();
    // G3 sits under A, so moving A under G3 would create a cycle.
    const code = await codeOf(
      moveSchoolLeaf(
        fake.prisma,
        moveInput({
          destinationOrganizationId: G3,
          actorScope: tenantWide,
        }),
      ),
    );
    expect(code).toBe(ErrorCode.SCHOOL_MOVE_DESTINATION_INVALID);
    expect(parentOf(fake.orgs(), A)).toBe(G);
  });

  it('FR-015 refuses a stale parent compare-and-set with no partial reparent', async () => {
    const fake = makeFake();
    const code = await codeOf(
      moveSchoolLeaf(
        fake.prisma,
        moveInput({
          expectedParentOrganizationId: G2,
          actorScope: tenantWide,
        }),
      ),
    );
    expect(code).toBe(ErrorCode.SCHOOL_MOVE_BASE_CONFLICT);
    expect(parentOf(fake.orgs(), A)).toBe(G);
    expect(fake.moves()).toHaveLength(0);
  });

  it('FR-015 replays the same intent to the same stored move without a second write', async () => {
    const fake = makeFake();
    await moveSchoolLeaf(fake.prisma, moveInput({ actorScope: tenantWide }));
    const updatesAfterFirst = fake.writes.orgUpdates;

    const replay = await moveSchoolLeaf(
      fake.prisma,
      moveInput({
        // A retry carries the original base; the stored move answers it.
        actorScope: tenantWide,
      }),
    );
    expect(replay).toEqual({
      organizationId: A,
      fromParentOrganizationId: G,
      toParentOrganizationId: G2,
      replayed: true,
    });
    expect(fake.writes.orgUpdates).toBe(updatesAfterFirst);
    expect(fake.moves()).toHaveLength(1);
  });

  it('FR-015 refuses an intent reused for a different destination', async () => {
    const fake = makeFake();
    await moveSchoolLeaf(fake.prisma, moveInput({ actorScope: tenantWide }));
    const code = await codeOf(
      moveSchoolLeaf(
        fake.prisma,
        moveInput({
          destinationOrganizationId: G3,
          expectedParentOrganizationId: G2,
          actorScope: tenantWide,
        }),
      ),
    );
    expect(code).toBe(ErrorCode.SCHOOL_MOVE_INTENT_CONFLICT);
    expect(fake.moves()).toHaveLength(1);
  });

  it('FR-015 lets exactly one of two concurrent moves from the same base win', async () => {
    const fake = makeFake();
    const first = moveSchoolLeaf(
      fake.prisma,
      moveInput({ actorScope: tenantWide }),
    );
    const second = moveSchoolLeaf(
      fake.prisma,
      moveInput({
        intentId: 'intent-move-0002-abcdef',
        destinationOrganizationId: G3,
        actorScope: tenantWide,
      }),
    );
    const outcomes = await Promise.allSettled([first, second]);
    const fulfilled = outcomes.filter((o) => o.status === 'fulfilled');
    const rejected = outcomes.filter(
      (o): o is PromiseRejectedResult => o.status === 'rejected',
    );

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(rejected[0].reason).toBeInstanceOf(DomainException);
    expect((rejected[0].reason as DomainException).code).toBe(
      ErrorCode.SCHOOL_MOVE_BASE_CONFLICT,
    );
    expect(fake.moves()).toHaveLength(1);
  });

  it('FR-015 rolls the parent change back when the move record cannot be written', async () => {
    const fake = makeFake({ failMoveInsert: true });
    await expect(
      moveSchoolLeaf(fake.prisma, moveInput({ actorScope: tenantWide })),
    ).rejects.toThrow('insert failed');
    expect(fake.writes.orgUpdates).toBe(1);
    expect(parentOf(fake.orgs(), A)).toBe(G);
    expect(fake.moves()).toHaveLength(0);
  });
});
