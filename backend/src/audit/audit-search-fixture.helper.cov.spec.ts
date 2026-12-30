import { auditRow, inMemoryAuditPrisma } from './audit-search-fixture.helper';

describe('inMemoryAuditPrisma fixture', () => {
  const t0 = new Date(Date.UTC(2026, 0, 1));
  const rows = [
    auditRow({
      id: 'r1',
      action: 'A',
      created_at: new Date(Date.UTC(2026, 0, 1)),
    }),
    auditRow({
      id: 'r2',
      action: 'B',
      created_at: new Date(Date.UTC(2026, 0, 2)),
    }),
    auditRow({
      id: 'r3',
      action: 'A',
      school_id: 'school-b',
      created_at: new Date(Date.UTC(2026, 0, 3)),
    }),
  ];

  it('evaluates equality, in, ranges and AND; undefined conds are ignored', async () => {
    const { prisma } = inMemoryAuditPrisma(rows);
    const count = (where: Record<string, unknown>) =>
      (
        prisma as never as {
          audit_logs: { count: (a: unknown) => Promise<number> };
        }
      ).audit_logs.count({ where });
    expect(await count({ action: 'A' })).toBe(2);
    expect(await count({ action: { in: ['B'] } })).toBe(1);
    expect(
      await count({
        created_at: { gte: t0, lte: new Date(Date.UTC(2026, 0, 2)) },
      }),
    ).toBe(2);
    expect(
      await count({ created_at: { lt: new Date(Date.UTC(2026, 0, 2)) } }),
    ).toBe(1);
    expect(
      await count({
        AND: [{ action: 'A' }, { school_id: 'school-b' }],
        tenant_id: undefined,
      }),
    ).toBe(1);
    expect(
      await (
        prisma as never as {
          audit_logs: { count: (a: unknown) => Promise<number> };
        }
      ).audit_logs.count({}),
    ).toBe(3);
  });

  it('orders newest first, pages with a keyset cursor and projects selected fields only', async () => {
    const { prisma } = inMemoryAuditPrisma(rows);
    const logs = (
      prisma as never as {
        audit_logs: {
          findMany: (a: unknown) => Promise<Record<string, unknown>[]>;
        };
      }
    ).audit_logs;
    const first = await logs.findMany({ take: 2 });
    expect(first.map((r) => r.id)).toEqual(['r3', 'r2']);
    expect(first[0]).not.toHaveProperty('changes');
    const next = await logs.findMany({ take: 2, cursor: { id: 'r2' } });
    expect(next.map((r) => r.id)).toEqual(['r2', 'r1']);
    expect(await logs.findMany({ take: 2, cursor: { id: 'missing' } })).toEqual(
      [],
    );
  });

  it('records written audit rows, stores and finds snapshots, and derives school organisation', async () => {
    const { prisma, snapshots, written } = inMemoryAuditPrisma([]);
    const p = prisma as never as Record<
      string,
      Record<string, (a: unknown) => Promise<unknown>>
    >;
    await p.audit_logs.create({ data: { action: 'X' } });
    expect(written).toEqual([{ action: 'X' }]);
    const snap = await p.audit_search_snapshots.create({
      data: { principal_id: 'p', intent_id: 'i' },
    });
    expect(snap).toMatchObject({ id: 'snap-1' });
    expect(snapshots).toHaveLength(1);
    expect(
      await p.audit_search_snapshots.findUnique({
        where: {
          principal_id_intent_id: { principal_id: 'p', intent_id: 'i' },
        },
      }),
    ).toMatchObject({ id: 'snap-1' });
    expect(
      await p.audit_search_snapshots.findUnique({
        where: {
          principal_id_intent_id: { principal_id: 'p', intent_id: 'zz' },
        },
      }),
    ).toBeNull();
    expect(
      await p.audit_search_snapshots.findFirst({
        where: { principal_id: 'p' },
      }),
    ).toMatchObject({ id: 'snap-1' });
    expect(
      await p.audit_search_snapshots.findFirst({
        where: { principal_id: 'q' },
      }),
    ).toBeNull();
    expect(
      await p.schools.findFirst({ where: { id: 's1', tenant_id: 't' } }),
    ).toEqual({
      id: 's1',
      organization_id: 'org-of-s1',
    });
  });
});
