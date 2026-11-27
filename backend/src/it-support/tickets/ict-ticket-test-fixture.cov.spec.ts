import {
  FakeIctPrisma,
  LEAF_S1,
  TENANT_A,
  uuid,
} from './ict-ticket-test.fixture';

const data = (over: Record<string, unknown> = {}) => ({
  tenant_id: TENANT_A,
  organization_id: LEAF_S1,
  intent_id: uuid(),
  version: 1,
  ...over,
});

describe('FakeIctPrisma double honours the predicate shapes the helpers emit', () => {
  it('matches without a where, with gte on dates, and refuses unsupported operators', async () => {
    const f = new FakeIctPrisma();
    const old = await f.ict_support_tickets.create({ data: data() });
    const fresh = await f.ict_support_tickets.create({ data: data() });
    expect(
      await f.ict_support_tickets.count({ where: undefined as never }),
    ).toBe(2);
    const gte = await f.ict_support_tickets.findMany({
      where: { created_at: { gte: old.created_at } },
      take: 10,
    });
    expect(gte).toHaveLength(2);
    const later = await f.ict_support_tickets.findMany({
      where: { created_at: { gte: fresh.created_at } },
      take: 10,
    });
    expect(later.map((r) => r.id)).toEqual([fresh.id]);
    expect(
      await f.ict_support_tickets.findMany({
        where: { id: { lt: 'x' } },
        take: 10,
      }),
    ).toEqual([]);
    expect(
      await f.ict_support_tickets.findMany({
        where: { created_at: { gte: 'not-a-date' } },
        take: 10,
      }),
    ).toEqual([]);
  });

  it('returns whole rows without select, pages newest first, and resumes after a cursor', async () => {
    const f = new FakeIctPrisma();
    const a = await f.ict_support_tickets.create({ data: data() });
    const b = await f.ict_support_tickets.create({ data: data() });
    const c = await f.ict_support_tickets.create({ data: data() });
    const whole = await f.ict_support_tickets.findFirst({
      where: { id: a.id },
    });
    expect(whole).toMatchObject({
      id: a.id,
      tenant_id: TENANT_A,
      assigned_to: null,
    });
    const page = await f.ict_support_tickets.findMany({
      where: { tenant_id: TENANT_A },
      take: 2,
    });
    expect(page.map((r) => r.id)).toEqual([c.id, b.id]);
    const next = await f.ict_support_tickets.findMany({
      where: { tenant_id: TENANT_A },
      take: 2,
      cursor: { id: b.id },
      skip: 1,
    });
    expect(next.map((r) => r.id)).toEqual([a.id]);
  });

  it('refuses a duplicate (tenant, intent) for tickets and intents like the unique index', async () => {
    const f = new FakeIctPrisma();
    const row = data({ intent_id: 'same' });
    await f.ict_support_tickets.create({ data: row });
    await expect(
      f.ict_support_tickets.create({ data: row }),
    ).rejects.toMatchObject({ code: 'P2002' });
    await f.ict_support_ticket_intents.create({ data: row });
    await expect(
      f.ict_support_ticket_intents.create({ data: row }),
    ).rejects.toMatchObject({ code: 'P2002' });
  });

  it('applies updateMany increments and plain sets, and defaults the raw count to zero', async () => {
    const f = new FakeIctPrisma();
    const t = await f.ict_support_tickets.create({ data: data() });
    const res = await f.ict_support_tickets.updateMany({
      where: { id: t.id },
      data: { version: { increment: 2 }, assigned_to: 'u1' },
    });
    expect(res.count).toBe(1);
    expect(f.tickets[0]).toMatchObject({ version: 3, assigned_to: 'u1' });
    expect(await f.$queryRaw()).toEqual([{ count: 0n }]);
  });

  it('rolls every collection back when a transaction throws', async () => {
    const f = new FakeIctPrisma();
    await expect(
      f.$transaction(async (tx) => {
        await tx.ict_support_tickets.create({ data: data() });
        await tx.audit_logs.create({ data: { action: 'x' } });
        throw new Error('abort');
      }),
    ).rejects.toThrow('abort');
    expect(f.tickets).toHaveLength(0);
    expect(f.audits).toHaveLength(0);
  });
});
