/**
 * FR-001 (BP-GLOBAL-AC-003): tenant, leaf school and actor come from the
 * verified principal; every query predicates tenant AND leaf; a cross-scope or
 * direct-object-reference attempt is the uniform not-found with a redacted log.
 */
import { Logger } from '@nestjs/common';
import { ICT_CAPABILITY as C } from '../../common/capabilities/ict-support.capabilities';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  getScopedTicket,
  listScopedTickets,
} from '../it-support-ticket-scope.helper';
import { requireIctActor, resolveActorLeaf } from './ict-ticket-access.helper';
import { createIctTicket } from './ict-ticket-create.helper';
import {
  FakeIctPrisma,
  LEAF_S1,
  LEAF_S2,
  REQUESTER,
  TECHNICIAN,
  TENANT_A,
  TENANT_B,
  ctxFor,
  grantRows,
  uuid,
} from './ict-ticket-test.fixture';

const asPrisma = (f: FakeIctPrisma) => f as unknown as PrismaService;
const create = (
  f: FakeIctPrisma,
  actor: string,
  leaf: string,
  tenant = TENANT_A,
) =>
  createIctTicket(asPrisma(f), ctxFor(actor, leaf, [], tenant), {
    intent_id: uuid(),
    title: 'Printer jam',
    category: 'hardware',
    priority: 'normal',
  });

describe('feature 20 BP-GLOBAL-AC-003 FR-001 server-derived scope and uniform not-found', () => {
  it('derives tenant and actor only from the verified principal', () => {
    expect(
      requireIctActor({ sub: REQUESTER, tenant_id: TENANT_A }, 'op'),
    ).toEqual({ tenantId: TENANT_A, actorId: REQUESTER });
    expect(() => requireIctActor({ sub: REQUESTER }, 'op')).toThrow();
    expect(() => requireIctActor(undefined, 'op')).toThrow();
  });

  it('derives the requester leaf from the live staff record, never the body', async () => {
    const f = new FakeIctPrisma();
    f.addStaff(REQUESTER, TENANT_A, LEAF_S1);
    await expect(
      resolveActorLeaf(asPrisma(f), { tenantId: TENANT_A, actorId: REQUESTER }),
    ).resolves.toBe(LEAF_S1);
    await expect(
      resolveActorLeaf(asPrisma(f), { tenantId: TENANT_B, actorId: REQUESTER }),
    ).resolves.toBeNull();
  });

  it('stores requester = actor and leaf = actor leaf', async () => {
    const f = new FakeIctPrisma();
    const out = await create(f, REQUESTER, LEAF_S1);
    expect(f.tickets[0]).toMatchObject({
      tenant_id: TENANT_A,
      organization_id: LEAF_S1,
      requested_by: REQUESTER,
    });
    expect(out.ticket.requested_by).toBe(REQUESTER);
  });

  it('a technician scoped to S1 gets the same not-found for an S2 ticket as for an unknown id', async () => {
    const f = new FakeIctPrisma();
    const s2 = await create(f, REQUESTER, LEAF_S2);
    const tech = ctxFor(TECHNICIAN, null, grantRows([C.TICKET_READ], LEAF_S1));
    const foreign = await getScopedTicket(
      asPrisma(f),
      tech,
      s2.ticket.id,
    ).catch((e) => e);
    const unknown = await getScopedTicket(asPrisma(f), tech, uuid()).catch(
      (e) => e,
    );
    expect(foreign.getStatus()).toBe(404);
    expect(foreign.getResponse()).toEqual(unknown.getResponse());
  });

  it('a foreign tenant never sees the ticket even with a matching leaf grant', async () => {
    const f = new FakeIctPrisma();
    const t = await create(f, REQUESTER, LEAF_S1);
    const other = ctxFor(
      TECHNICIAN,
      null,
      grantRows([C.TICKET_READ], LEAF_S1),
      TENANT_B,
    );
    await expect(
      getScopedTicket(asPrisma(f), other, t.ticket.id),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('every list query carries tenant_id', async () => {
    const f = new FakeIctPrisma();
    await create(f, REQUESTER, LEAF_S1);
    await listScopedTickets(asPrisma(f), ctxFor(REQUESTER, LEAF_S1), {
      limit: 25,
    });
    expect(f.wheres.length).toBeGreaterThan(0);
    for (const where of f.wheres)
      expect(
        where.tenant_id ??
          (where.AND as Array<Record<string, unknown>>)?.[0]?.tenant_id,
      ).toBe(TENANT_A);
  });

  it('logs the denial without any identifier or payload', async () => {
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const f = new FakeIctPrisma();
    const t = await create(f, REQUESTER, LEAF_S2);
    await getScopedTicket(
      asPrisma(f),
      ctxFor(TECHNICIAN, LEAF_S1),
      t.ticket.id,
    ).catch(() => undefined);
    const logged = warn.mock.calls.map((c) => String(c[0])).join('\n');
    expect(logged).toContain('ict.access.denied');
    for (const id of [
      t.ticket.id,
      TENANT_A,
      LEAF_S1,
      LEAF_S2,
      TECHNICIAN,
      REQUESTER,
    ])
      expect(logged).not.toContain(id);
    warn.mockRestore();
  });
});
