import { createFakePrisma } from './organization-institutions-spec-fixture';

describe('institution spec fixture query shapes', () => {
  it('sorts dates, applies take, rolls back and refuses a duplicate version', async () => {
    const { prisma, tables } = createFakePrisma([]);
    await prisma.audit_logs.findMany();
    const day = new Date('2026-02-01T00:00:00Z');
    tables.audit_logs.push(
      { id: 'b', created_at: day, n: 2 },
      { id: 'a', created_at: new Date('2026-01-01T00:00:00Z'), n: 1 },
    );
    const desc = await prisma.audit_logs.findMany({
      orderBy: { created_at: 'desc' },
    });
    expect(desc[0].id).toBe('b');
    const asc = await prisma.audit_logs.findMany({
      orderBy: { n: 'asc' },
      take: 1,
    });
    expect(asc).toHaveLength(1);
    const all = await prisma.audit_logs.findMany({});
    expect(all).toHaveLength(2);
    const none = await prisma.schools.findFirst();
    expect(none).toBeNull();
    await expect(
      prisma.$transaction(async () => {
        await prisma.audit_logs.create({ data: { action: 'inside' } });
        throw new Error('rollback');
      }),
    ).rejects.toThrow('rollback');
    expect(tables.audit_logs.some((row) => row.action === 'inside')).toBe(
      false,
    );
    await prisma.institution_taxonomy_versions.create({
      data: { organization_id: 'org-1', version_no: 1 },
    });
    await expect(
      prisma.institution_taxonomy_versions.create({
        data: { organization_id: 'org-1', version_no: 1 },
      }),
    ).rejects.toMatchObject({ code: 'P2002' });
    const counted = await prisma.audit_logs.count({ where: { id: 'a' } });
    expect(counted).toBe(1);
    const lt = await prisma.audit_logs.findMany({ where: { n: { lt: 2 } } });
    expect(lt.map((row) => row.id)).toEqual(['a']);
    const lte = await prisma.audit_logs.findMany({
      where: { created_at: { lte: day } },
    });
    expect(lte.length).toBe(2);
    const inside = await prisma.audit_logs.findMany({
      where: { id: { in: ['a'] } },
    });
    expect(inside).toHaveLength(1);
  });
});
