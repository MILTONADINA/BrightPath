import { asPrisma, matches, type Row } from '../common/testing/in-memory-where';
import {
  auditSchoolWhere,
  securityAuditSubjectWhere,
} from './audit-school-scope.helper';

const schoolScope = { tenantWide: false, organizationIds: ['org-a'] };
const tenantScope = { tenantWide: true, organizationIds: [] };

function database(profiles: Row[] = []) {
  const findMany = jest.fn(
    async (args: {
      where: Row;
      take: number;
      cursor?: { id: string };
      skip?: number;
    }) => {
      const rows = profiles.filter((row) => matches(row, args.where));
      const start = args.cursor
        ? rows.findIndex((row) => row.id === args.cursor?.id) + (args.skip ?? 0)
        : 0;
      return rows.slice(start, start + args.take);
    },
  );
  const db = {
    profiles: { findMany },
    schools: { findMany: jest.fn(async () => [{ id: 'school-row-a' }]) },
  };
  return { db, prisma: asPrisma(db) };
}

describe('INV-TENANCY-002 audit school predicates', () => {
  it('enumerates every authorized subject through bounded keyset reads, without a first-page truncation', async () => {
    const profiles = Array.from({ length: 101 }, (_, index) => ({
      id: `person-${String(index).padStart(3, '0')}`,
      tenant_id: 'tenant-a',
      organization_id: 'org-a',
    }));
    const { db, prisma } = database(profiles);
    const where = await securityAuditSubjectWhere(
      prisma,
      'tenant-a',
      schoolScope,
    );
    expect(where.user_id?.in).toEqual(profiles.map((row) => row.id));
    expect(db.profiles.findMany).toHaveBeenCalledTimes(2);
    expect(db.profiles.findMany).toHaveBeenNthCalledWith(2, {
      where: { tenant_id: 'tenant-a', organization_id: { in: ['org-a'] } },
      select: { id: true },
      orderBy: { id: 'asc' },
      take: 100,
      cursor: { id: 'person-099' },
      skip: 1,
    });
  });

  it('refuses a subject set beyond the materialisation ceiling instead of returning a partial scope', async () => {
    let page = 0;
    const findMany = jest.fn(async () => {
      // Finite on purpose: without the ceiling the read completes and this test fails cleanly.
      if (page > 2100) return [];
      const base = page++ * 100;
      return Array.from({ length: 100 }, (_, index) => ({
        id: `person-${base + index}`,
      }));
    });
    const prisma = asPrisma({ profiles: { findMany } });
    await expect(
      securityAuditSubjectWhere(prisma, 'tenant-a', schoolScope),
    ).rejects.toMatchObject({ status: 413 });
    // 200,000 rows are admitted; the page that would cross the ceiling is refused before it is kept.
    expect(findMany).toHaveBeenCalledTimes(2001);
  });

  it('excludes sibling, foreign-tenant, null-school and missing subjects', async () => {
    const { prisma } = database([
      { id: 'local', tenant_id: 'tenant-a', organization_id: 'org-a' },
      { id: 'sibling', tenant_id: 'tenant-a', organization_id: 'org-b' },
      { id: 'foreign', tenant_id: 'tenant-b', organization_id: 'org-a' },
      { id: 'unfiled', tenant_id: 'tenant-a', organization_id: null },
    ]);
    const where = await securityAuditSubjectWhere(
      prisma,
      'tenant-a',
      schoolScope,
    );
    const rows = [
      'local',
      'sibling',
      'foreign',
      'unfiled',
      'missing',
      null,
    ].map((user_id) => ({ user_id }));
    expect(rows.filter((row) => matches(row, where))).toEqual([
      { user_id: 'local' },
    ]);
  });

  it('maps organization authority into school ids, never comparing unlike id spaces', async () => {
    const { db, prisma } = database();
    await expect(
      auditSchoolWhere(prisma, 'tenant-a', schoolScope),
    ).resolves.toEqual({ school_id: { in: ['school-row-a'] } });
    expect(db.schools.findMany).toHaveBeenCalledWith({
      where: { tenant_id: 'tenant-a', organization_id: { in: ['org-a'] } },
      select: { id: true },
      take: 1,
    });
  });

  it.each([undefined, { tenantWide: false, organizationIds: [] }])(
    'missing/empty authority fails closed without reading subject or school directories: %j',
    async (scope) => {
      const { db, prisma } = database();
      await expect(
        securityAuditSubjectWhere(prisma, 'tenant-a', scope),
      ).resolves.toEqual({ user_id: { in: [] } });
      await expect(
        auditSchoolWhere(prisma, 'tenant-a', scope),
      ).resolves.toEqual({ school_id: { in: [] } });
      expect(db.profiles.findMany).not.toHaveBeenCalled();
      expect(db.schools.findMany).not.toHaveBeenCalled();
    },
  );

  it('retains explicit tenant-wide authority without a subject expansion', async () => {
    const { db, prisma } = database();
    await expect(
      securityAuditSubjectWhere(prisma, 'tenant-a', tenantScope),
    ).resolves.toEqual({});
    await expect(
      auditSchoolWhere(prisma, 'tenant-a', tenantScope),
    ).resolves.toEqual({});
    expect(db.profiles.findMany).not.toHaveBeenCalled();
    expect(db.schools.findMany).not.toHaveBeenCalled();
  });
});
