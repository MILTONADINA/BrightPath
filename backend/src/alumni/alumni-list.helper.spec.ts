import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { listAlumniPage } from './alumni-list.helper';

const TENANT_WIDE = { tenantWide: true, organizationIds: [] };

describe('listAlumniPage', () => {
  const findMany = jest.fn();
  const prisma = { alumni: { findMany } } as unknown as PrismaService;

  beforeEach(() => jest.clearAllMocks());

  it('returns an advancing cursor instead of silently dropping row 101', async () => {
    findMany.mockResolvedValue([
      { id: 'id-z-tag', graduation_year: 2026 },
      { id: 'id-y-tag', graduation_year: 2026 },
      { id: 'id-x-overflow-tag', graduation_year: 2025 },
    ]);

    const first = await listAlumniPage(prisma, 'tenant-tag', TENANT_WIDE, {
      limit: 2,
    });

    expect(first.data).not.toHaveLength(0);
    expect(first.data.map((row) => row.id)).toEqual(['id-z-tag', 'id-y-tag']);
    expect(first.meta).toMatchObject({ limit: 2, hasMore: true });
    expect(first.meta.nextCursor).toEqual(expect.any(String));
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: 'tenant-tag' },
        orderBy: [{ graduation_year: 'desc' }, { id: 'desc' }],
        take: 3,
      }),
    );

    findMany.mockResolvedValueOnce([]);
    await listAlumniPage(prisma, 'tenant-tag', TENANT_WIDE, {
      limit: 2,
      after: first.meta.nextCursor!,
    });
    expect(findMany.mock.calls[1][0].where.AND).toEqual([
      {
        OR: [
          { graduation_year: { lt: 2026 } },
          { graduation_year: 2026, id: { lt: 'id-y-tag' } },
        ],
      },
    ]);
  });

  it('preserves a complete final page with explicit terminal metadata', async () => {
    findMany.mockResolvedValue([
      { id: 'first-legitimate-tag', graduation_year: 2024 },
      { id: 'second-legitimate-tag', graduation_year: 2023 },
    ]);

    const page = await listAlumniPage(prisma, 'tenant-tag', TENANT_WIDE, {
      limit: 2,
    });

    expect(page.data).not.toHaveLength(0);
    expect(page.data.map((row) => row.id)).toEqual([
      'first-legitimate-tag',
      'second-legitimate-tag',
    ]);
    expect(page.meta).toEqual({
      limit: 2,
      hasMore: false,
      nextCursor: null,
    });
    expect(findMany.mock.calls[0][0].take).toBe(3);
  });

  it('rejects malformed cursors rather than repeating the first page', async () => {
    await expect(
      listAlumniPage(prisma, 'tenant-tag', TENANT_WIDE, {
        after: 'not-a-cursor',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(findMany).not.toHaveBeenCalled();
  });

  it('searches the displayed student identity, including a full name', async () => {
    findMany.mockResolvedValue([]);

    await listAlumniPage(prisma, 'tenant-tag', TENANT_WIDE, {
      search: 'John Doe',
    });

    const where = findMany.mock.calls[0][0].where;
    expect(where.tenant_id).toBe('tenant-tag');
    expect(where.AND).toHaveLength(2);
    expect(where.AND[0]).toEqual({
      OR: [
        {
          students: {
            is: {
              OR: [
                { first_name: { contains: 'John', mode: 'insensitive' } },
                { last_name: { contains: 'John', mode: 'insensitive' } },
                {
                  admission_number: {
                    contains: 'John',
                    mode: 'insensitive',
                  },
                },
              ],
            },
          },
        },
      ],
    });
    expect(where.AND[1].OR[0].students.is.OR[0].first_name.contains).toBe(
      'Doe',
    );
  });

  it('graph-alumni-directory-mentorship FR-002 never matches a contact point (current_email)', async () => {
    findMany.mockResolvedValue([]);

    await listAlumniPage(prisma, 'tenant-tag', TENANT_WIDE, {
      search: 'grad@example.com',
    });

    const where = findMany.mock.calls[0][0].where;
    expect(JSON.stringify(where)).not.toContain('current_email');
    expect(JSON.stringify(where)).not.toContain('current_phone');
  });
});

// ---------------------------------------------------------------------------
// Feature 45 Test Coverage Map, D4 behaviour anchor (BP-BLUEPRINT-0716).
// ---------------------------------------------------------------------------
import { AlumniDirectoryService } from './alumni-directory.service';
import { admitLegacyAlumniListQuery } from './alumni-legacy-directory.helper';
import type { AlumniDiscoveryRecord, AlumniFieldGrantPort } from './alumni-field-grants.port';
import type { FieldGrant } from '../common/graph-alumni-directory-mentorship-policy-helper';
import { ErrorCode } from '../common/errors/error-codes';

describe('graph-alumni-directory-mentorship D4 behaviour', () => {
  const SCOPE = { tenantId: 't-1', organizationId: 'o-1', actorId: 'staff-1' };
  const PAST = new Date('2020-01-01T00:00:00Z');
  const g = (field: FieldGrant['field']): FieldGrant => ({
    field, audience: 'STAFF', purpose: 'DIRECTORY', windowStart: PAST, windowEnd: null, revokedAt: null,
  });
  interface P { id: string; employer: string; country: string }

  function directory(people: P[]) {
    const prisma = {
      alumni: {
        findMany: jest.fn().mockResolvedValue(
          people.map((p) => ({
            id: p.id, full_name: `Person ${p.id}`, graduation_year: 2015, degree_obtained: 'Science',
            current_country: p.country, alumni_employment: [{ company_name: p.employer, industry: 'Energy' }],
          })),
        ),
      },
      mentor_offers: { findMany: jest.fn().mockResolvedValue([]) },
      alumni_directory_disclosure_policies: {
        findFirst: jest.fn().mockResolvedValue({ min_cohort: 10, mode: 'DENY' }),
      },
      alumni_directory_query_budgets: {
        findFirst: jest.fn().mockResolvedValue(null),
        count: jest.fn().mockResolvedValue(0),
        createMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const port: AlumniFieldGrantPort = {
      discoveryRecords: jest.fn(async (_t: string, _o: string, ids: readonly string[]) => {
        const m = new Map<string, AlumniDiscoveryRecord>();
        for (const id of ids) {
          m.set(id, { alumniId: id, grants: [g('NAME'), g('EMPLOYER'), g('LOCATION_COUNTRY')], discoverySuspended: false });
        }
        return m;
      }),
      currentPurposeGrant: jest.fn().mockResolvedValue(null),
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return new AlumniDirectoryService(prisma as any, port);
  }

  const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  // Two adjacent cohorts: 10 at Acme in GH and the protected person P at
  // Acme in KE. Acme alone (11) is disclosable; Acme+KE (1) is not.
  const ghCohort: P[] = Array.from({ length: 10 }, (_, i) => ({ id: uuid(i + 1), employer: 'Acme', country: 'GH' }));
  const protectedPerson: P = { id: uuid(99), employer: 'Acme', country: 'KE' };

  it('BP-BLUEPRINT-0716-AC-001 Intersecting filters cannot reveal a protected person', async () => {
    const withP = directory([...ghCohort, protectedPerson]);
    const withoutP = directory(ghCohort);

    const wide = await withP.search(SCOPE, 'DIRECTORY', { EMPLOYER: ['Acme'] });
    expect(wide.disclosed).toBe(true);

    // The intersection below the minimum answers exactly like a no-match in
    // rows, pagination and count, whether or not P exists.
    const narrowWith = await withP.search(SCOPE, 'DIRECTORY', { EMPLOYER: ['Acme'], LOCATION_COUNTRY: ['KE'] });
    const narrowWithout = await withoutP.search(SCOPE, 'DIRECTORY', { EMPLOYER: ['Acme'], LOCATION_COUNTRY: ['KE'] });
    const noMatch = await withP.search(SCOPE, 'DIRECTORY', { EMPLOYER: ['Nobody Ltd'] });
    expect(narrowWith).toEqual(narrowWithout);
    expect(narrowWith).toEqual(noMatch);
    expect(narrowWith).toEqual({ data: [], disclosed: false, nextCursor: null });
    const countWith = await withP.count(SCOPE, 'DIRECTORY', { EMPLOYER: ['Acme'], LOCATION_COUNTRY: ['KE'] });
    expect(countWith).toEqual(await withoutP.count(SCOPE, 'DIRECTORY', { EMPLOYER: ['Acme'], LOCATION_COUNTRY: ['KE'] }));
    expect(countWith).toEqual({ disclosed: false, count: null });
    // The adjacent GH cohort (at the floor) is disclosed; the wide query's
    // rows/count are suppressed by the same policy class only below the
    // floor, so no channel reports the KE intersection of one.
    const gh = await withP.count(SCOPE, 'DIRECTORY', { EMPLOYER: ['Acme'], LOCATION_COUNTRY: ['GH'] });
    expect(gh).toEqual({ disclosed: true, count: 10 });

    // The legacy record list cannot be used to intersect a discovery term
    // with a cohort year: any `search` is refused identically, matching or not.
    const refuse = (q: Record<string, unknown>) => {
      try {
        admitLegacyAlumniListQuery(q);
      } catch (e) {
        return (e as { code: string }).code;
      }
      return 'ADMITTED';
    };
    expect(refuse({ graduationYear: 2015, search: 'Acme' })).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
    expect(refuse({ graduationYear: 2015, search: 'zzz-no-match' })).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
    expect(refuse({ graduationYear: 2015 })).toBe('ADMITTED');
    // The admitted record list stays tenant-scoped.
    findManyForList.mockResolvedValue([]);
    await listAlumniPage(listPrisma, 't-1', TENANT_WIDE, admitLegacyAlumniListQuery({ graduationYear: 2015 }));
    expect(findManyForList.mock.calls[0][0].where).toMatchObject({ tenant_id: 't-1', graduation_year: 2015 });
    expect(findManyForList.mock.calls[0][0].where.AND).toBeUndefined();
  });

  const findManyForList = jest.fn();
  const listPrisma = { alumni: { findMany: findManyForList } } as unknown as PrismaService;
});
