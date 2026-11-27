import {
  alumniLeafWhere,
  computeMatches,
  currentDisclosurePolicy,
  decodeDirectoryCursor,
  encodeDirectoryCursor,
  filterDigest,
  filtersFromQuery,
  loadDirectoryCandidates,
  pageUnderPolicy,
} from './alumni-directory-mentorship.helper';

jest.mock('../common/graph-alumni-directory-mentorship-policy-helper', () => ({
  activeGrantedFields: jest.fn(() => ['NAME']),
  applyDisclosurePolicy: jest.fn((count: number) => ({ disclosed: count > 0 })),
  canonicalFilterKey: jest.fn(() => 'purpose-key'),
  matchesDirectoryFilters: jest.fn(
    (_v: unknown, _g: unknown, filters: { INDUSTRY?: string[] }) =>
      !filters.INDUSTRY,
  ),
  projectPublishedFields: jest.fn((v: { NAME: string | null }) =>
    v.NAME ? { NAME: v.NAME } : null,
  ),
}));

const scope = { tenantId: 'tenant-test-1', organizationId: 'org-test-1' };

describe('alumni directory computation', () => {
  it('builds filters, a digest and the leaf predicate', () => {
    expect(
      filtersFromQuery({
        graduationYear: ['2020'],
        programme: ['CS'],
        industry: ['Edu'],
        employer: ['School'],
        locationCountry: ['KE'],
        mentorshipAvailability: ['AVAILABLE'],
      } as never),
    ).toMatchObject({
      GRADUATION_YEAR: ['2020'],
      MENTORSHIP_AVAILABILITY: ['AVAILABLE'],
    });
    expect(filtersFromQuery({} as never)).toEqual({});
    expect(filterDigest('ALUMNI' as never, {})).toHaveLength(64);
    expect(alumniLeafWhere(scope as never)).toEqual({
      tenant_id: 'tenant-test-1',
      students: {
        is: { tenant_id: 'tenant-test-1', organization_id: 'org-test-1' },
      },
    });
  });

  it('loads candidates, flags the materialization cap, and matches a page', async () => {
    const rows = [
      {
        id: 'b-profile',
        full_name: null,
        graduation_year: 2020,
        degree_obtained: null,
        current_country: null,
        alumni_employment: [],
      },
      {
        id: 'a-profile',
        full_name: 'Ada',
        graduation_year: 2019,
        degree_obtained: 'CS',
        current_country: 'KE',
        alumni_employment: [{ company_name: 'School', industry: 'Edu' }],
      },
    ];
    const prisma = {
      alumni: { findMany: jest.fn().mockResolvedValue(rows) },
      mentor_offers: {
        findMany: jest.fn().mockResolvedValue([{ alumni_id: 'a-profile' }]),
      },
      alumni_directory_disclosure_policies: { findFirst: jest.fn() },
    };
    const loaded = await loadDirectoryCandidates(
      prisma as never,
      scope as never,
      'a-profile',
    );
    expect(loaded.overLimit).toBe(false);
    expect(prisma.alumni.findMany.mock.calls[0][0].where.id).toBe('a-profile');
    expect(loaded.values.get('a-profile')).toMatchObject({
      NAME: 'Ada',
      MENTORSHIP_AVAILABILITY: 'AVAILABLE',
      EMPLOYER: 'School',
    });
    expect(loaded.values.get('b-profile')?.MENTORSHIP_AVAILABILITY).toBeNull();

    const records = new Map([
      ['a-profile', { discoverySuspended: false, grants: [] }],
      ['b-profile', { discoverySuspended: true, grants: [] }],
    ]);
    const matches = computeMatches(
      loaded.values,
      records as never,
      'ALUMNI' as never,
      'DIRECTORY' as never,
      {} as never,
      new Date('2026-01-01T00:00:00.000Z'),
    );
    expect(matches.map((m) => m.profileId)).toEqual(['a-profile']);
    const filtered = computeMatches(
      loaded.values,
      records as never,
      'ALUMNI' as never,
      'DIRECTORY' as never,
      { INDUSTRY: ['Edu'] } as never,
      new Date(),
    );
    expect(filtered).toEqual([]);

    const cursor = encodeDirectoryCursor('a-profile');
    expect(decodeDirectoryCursor(undefined)).toBeNull();
    expect(decodeDirectoryCursor('%%%')).toBe('');
    expect(decodeDirectoryCursor(cursor)).toBe('');
    const page = pageUnderPolicy(
      matches,
      { minCohort: 1, mode: 'DENY' },
      1,
      null,
    );
    expect(page.disclosed).toBe(true);
    expect(page.data).toHaveLength(1);
    expect(pageUnderPolicy(matches, null, 1, '')).toEqual({
      data: [],
      disclosed: false,
      nextCursor: null,
    });
    expect(pageUnderPolicy([], null, 1, null).disclosed).toBe(false);

    prisma.alumni_directory_disclosure_policies.findFirst.mockResolvedValueOnce(
      null,
    );
    await expect(
      currentDisclosurePolicy(prisma as never, scope as never, new Date()),
    ).resolves.toBeNull();
    prisma.alumni_directory_disclosure_policies.findFirst.mockResolvedValueOnce(
      { min_cohort: 5, mode: 'DENY' },
    );
    await expect(
      currentDisclosurePolicy(prisma as never, scope as never, new Date()),
    ).resolves.toEqual({ minCohort: 5, mode: 'DENY' });
    prisma.alumni_directory_disclosure_policies.findFirst.mockResolvedValueOnce(
      { min_cohort: 5, mode: 'ALLOW' },
    );
    await expect(
      currentDisclosurePolicy(prisma as never, scope as never, new Date()),
    ).resolves.toBeNull();
  });
});
