import { ErrorCode } from '../../common/errors/error-codes';
import { ICT_CAPABILITY as C } from '../../common/capabilities/ict-support.capabilities';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  leafScopeWhere,
  loadIctActorContext,
  requireLeafCapability,
  resolveActorLeaf,
  ticketReadWhere,
} from './ict-ticket-access.helper';
import { createIctTicket } from './ict-ticket-create.helper';
import {
  FakeIctPrisma,
  LEAF_S1,
  LEAF_S2,
  REQUESTER,
  TENANT_A,
  ctxFor,
  grantRows,
  staticGrantSource,
  uuid,
} from './ict-ticket-test.fixture';

const codeOf = async (p: Promise<unknown> | (() => unknown)) => {
  try {
    await (typeof p === 'function' ? p() : p);
  } catch (e) {
    return (e as { code?: string }).code;
  }
  throw new Error('expected refusal');
};
const body = (intent = uuid()) =>
  ({
    intent_id: intent,
    title: 'Projector',
    category: 'hardware',
    priority: 'low',
  }) as never;

describe('actor leaf and scope predicates', () => {
  it('resolves the staff leaf in this tenant and loads grants alongside it', async () => {
    const f = new FakeIctPrisma();
    f.addStaff(REQUESTER, TENANT_A, LEAF_S1);
    const actor = { tenantId: TENANT_A, actorId: REQUESTER };
    expect(await resolveActorLeaf(f as unknown as PrismaService, actor)).toBe(
      LEAF_S1,
    );
    expect(
      await resolveActorLeaf(f as unknown as PrismaService, {
        ...actor,
        actorId: 'nobody',
      }),
    ).toBeNull();
    const ctx = await loadIctActorContext(
      f as unknown as PrismaService,
      staticGrantSource({ [REQUESTER]: grantRows([C.TICKET_READ], LEAF_S1) }),
      actor,
    );
    expect(ctx).toMatchObject({
      tenantId: TENANT_A,
      actorId: REQUESTER,
      leafId: LEAF_S1,
      grants: [{ capability: C.TICKET_READ, organization_id: LEAF_S1 }],
    });
  });

  it('a tenant-wide grant is an unrestricted leaf predicate and an empty grant is none, never all', () => {
    expect(leafScopeWhere({ tenantWide: true, organizationIds: [] })).toEqual(
      {},
    );
    expect(
      leafScopeWhere({ tenantWide: false, organizationIds: [] }),
    ).toBeNull();
    expect(
      leafScopeWhere({ tenantWide: false, organizationIds: [LEAF_S1] }),
    ).toEqual({ organization_id: { in: [LEAF_S1] } });
  });

  it('a read predicate with no leaf and no grant matches no ticket but stays tenant-scoped', () => {
    const ctx = ctxFor(REQUESTER, null, []);
    expect(
      ticketReadWhere(ctx, { tenantWide: false, organizationIds: [] }),
    ).toEqual({ tenant_id: TENANT_A, id: { in: [] } });
    const withLeaf = ticketReadWhere(ctxFor(REQUESTER, LEAF_S1), {
      tenantWide: false,
      organizationIds: [LEAF_S2],
    });
    expect(withLeaf).toEqual({
      tenant_id: TENANT_A,
      AND: [
        {
          OR: [
            { requested_by: REQUESTER, organization_id: LEAF_S1 },
            { organization_id: { in: [LEAF_S2] } },
          ],
        },
      ],
    });
  });

  it('a leaf outside the capability grant answers a uniform not-found', async () => {
    const ctx = ctxFor('tech', null, grantRows([C.TICKET_ASSIGN], LEAF_S1));
    expect(() =>
      requireLeafCapability(ctx, C.TICKET_ASSIGN, LEAF_S1, 'op'),
    ).not.toThrow();
    expect(
      await codeOf(() =>
        requireLeafCapability(ctx, C.TICKET_ASSIGN, LEAF_S2, 'op'),
      ),
    ).toBe(ErrorCode.ICT_RESOURCE_NOT_FOUND);
  });
});

describe('createIctTicket guards and races', () => {
  it('refuses a principal with no staff leaf before any write', async () => {
    const f = new FakeIctPrisma();
    expect(
      await codeOf(
        createIctTicket(
          f as unknown as PrismaService,
          ctxFor(REQUESTER, null),
          body(),
        ),
      ),
    ).toBe(ErrorCode.ICT_CAPABILITY_DENIED);
    expect(f.tickets).toHaveLength(0);
  });

  it('a replayed intent whose ticket is unreadable answers not-found', async () => {
    const f = new FakeIctPrisma();
    const prisma = f as unknown as PrismaService;
    const dto = body();
    await createIctTicket(prisma, ctxFor(REQUESTER, LEAF_S1), dto);
    const real = f.ict_support_tickets.findFirst;
    f.ict_support_tickets.findFirst = async () => null;
    expect(
      await codeOf(createIctTicket(prisma, ctxFor(REQUESTER, LEAF_S1), dto)),
    ).toBe(ErrorCode.ICT_RESOURCE_NOT_FOUND);
    f.ict_support_tickets.findFirst = real;
  });

  it('a lost unique race answers the winner ticket as a replay, or rethrows when none committed', async () => {
    const f = new FakeIctPrisma();
    const prisma = f as unknown as PrismaService;
    const dto = body();
    const first = await createIctTicket(
      prisma,
      ctxFor(REQUESTER, LEAF_S1),
      dto,
    );
    const realTx = f.$transaction;
    f.$transaction = (async () => {
      throw Object.assign(new Error('unique'), { code: 'P2002' });
    }) as never;
    const again = await createIctTicket(
      prisma,
      ctxFor(REQUESTER, LEAF_S1),
      dto,
    );
    expect(again).toMatchObject({
      replayed: true,
      ticket: { id: first.ticket.id },
    });
    const boom = Object.assign(new Error('unique'), { code: 'P2002' });
    f.$transaction = (async () => {
      throw boom;
    }) as never;
    await expect(
      createIctTicket(prisma, ctxFor(REQUESTER, LEAF_S1), body()),
    ).rejects.toBe(boom);
    f.$transaction = realTx;
  });
});
