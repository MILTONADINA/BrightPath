import {
  CohortExportStudentRosterSource,
  ROSTER_MEMBER_READ_CEILING,
  rosterFilterWhere,
} from './cohort-export-student-roster.source';
import { CohortTooLargeError } from './cohort-export-ports';

const T = 'tenant-1';
const ORG = '11111111-1111-4111-8111-111111111111';
const at = new Date('2026-03-01T00:00:00Z');

describe('rosterFilterWhere', () => {
  it('returns nothing for no filters', () => {
    expect(rosterFilterWhere({})).toEqual({});
  });
  it('accepts a uuid school and an allow-listed status', () => {
    expect(
      rosterFilterWhere({ organization_id: ORG, current_status: 'withdrawn' }),
    ).toEqual({
      organization_id: ORG,
      current_status: 'withdrawn',
    });
  });
  it.each([
    [{ organization_id: 'not-a-uuid' }, 'organization_id'],
    [{ current_status: "x'; DROP TABLE students;--" }, 'current_status'],
    [{ current_status: 'deleted' }, 'current_status'],
    [{ admission_number: '1' }, 'admission_number'],
  ])('refuses %j', (filters, key) => {
    expect(() => rosterFilterWhere(filters as Record<string, string>)).toThrow(
      `filter ${key} is not allowed`,
    );
  });
});

describe('CohortExportStudentRosterSource', () => {
  const build = () => {
    const prisma: any = { students: { findMany: jest.fn() } };
    return { prisma, src: new CohortExportStudentRosterSource(prisma) };
  };

  it('declares the administrative report roster contract', () => {
    const { src } = build();
    expect(src.purpose).toBe('ADMINISTRATIVE_REPORT');
    expect(src.format).toBe('csv');
    expect(src.columns).toEqual([
      'admission_number',
      'first_name',
      'last_name',
      'current_status',
    ]);
  });

  it('resolves members with tenant, scope, filter and live-row predicates ANDed together', async () => {
    const { src, prisma } = build();
    prisma.students.findMany.mockResolvedValue([
      { id: 's1', organization_id: ORG, updated_at: at },
    ]);
    const scope = { tenantWide: false, organizationIds: [ORG] };
    const out = await src.resolveMembers(T, scope, {
      current_status: 'active',
    });
    expect(out).toEqual([
      {
        source_id: 's1',
        organization_id: ORG,
        source_version: at.toISOString(),
      },
    ]);
    const call = prisma.students.findMany.mock.calls[0][0];
    expect(call.where.AND).toHaveLength(3);
    expect(JSON.stringify(call.where.AND[0])).toContain(T);
    expect(call.where.AND[1]).toEqual({ current_status: 'active' });
    expect(call.where.AND[2]).toEqual({ deleted_at: null });
    expect(call.take).toBe(ROSTER_MEMBER_READ_CEILING + 1);
    expect(call.orderBy).toEqual({ id: 'asc' });
  });

  it('refuses a cohort above the ceiling instead of truncating', async () => {
    const { src, prisma } = build();
    prisma.students.findMany.mockResolvedValue(
      Array.from({ length: ROSTER_MEMBER_READ_CEILING + 1 }, (_, i) => ({
        id: `s${i}`,
        organization_id: ORG,
        updated_at: at,
      })),
    );
    await expect(
      src.resolveMembers(T, { tenantWide: true, organizationIds: [] }, {}),
    ).rejects.toBeInstanceOf(CohortTooLargeError);
  });

  it('rejects a disallowed filter before reading', async () => {
    const { src, prisma } = build();
    await expect(
      src.resolveMembers(
        T,
        { tenantWide: true, organizationIds: [] },
        { x: '1' },
      ),
    ).rejects.toThrow('not allowed');
    expect(prisma.students.findMany).not.toHaveBeenCalled();
  });

  it('reads rows inside tenant and school and returns row versions plus only the export columns', async () => {
    const { src, prisma } = build();
    prisma.students.findMany.mockResolvedValue([
      {
        id: 's1',
        tenant_id: T,
        organization_id: ORG,
        updated_at: at,
        admission_number: 'A1',
        first_name: 'Ann',
        last_name: 'Lee',
        current_status: 'active',
      },
    ]);
    const out = await src.readRows(T, [ORG], ['s1', 's2']);
    expect(prisma.students.findMany.mock.calls[0][0]).toMatchObject({
      where: {
        tenant_id: T,
        organization_id: { in: [ORG] },
        id: { in: ['s1', 's2'] },
      },
      take: 2,
    });
    expect(out.versions).toEqual([
      {
        source_id: 's1',
        tenant_id: T,
        organization_id: ORG,
        source_version: at.toISOString(),
      },
    ]);
    expect(out.rows).toEqual([
      {
        admission_number: 'A1',
        first_name: 'Ann',
        last_name: 'Lee',
        current_status: 'active',
      },
    ]);
    expect(Object.keys(out.rows[0])).not.toContain('tenant_id');
  });
});
