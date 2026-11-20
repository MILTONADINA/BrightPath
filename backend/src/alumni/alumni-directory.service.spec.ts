import { AlumniDirectoryService } from './alumni-directory.service';
import type {
  AlumniDiscoveryRecord,
  AlumniFieldGrantPort,
} from './alumni-field-grants.port';
import type { FieldGrant } from '../common/graph-alumni-directory-mentorship-policy-helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

const SCOPE = { tenantId: 't-1', organizationId: 'o-1', actorId: 'staff-1' };
const PAST = new Date('2020-01-01T00:00:00Z');

function uuid(n: number): string {
  return `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
}

function grant(
  field: FieldGrant['field'],
  extra: Partial<FieldGrant> = {},
): FieldGrant {
  return {
    field,
    audience: 'STAFF',
    purpose: 'DIRECTORY',
    windowStart: PAST,
    windowEnd: null,
    revokedAt: null,
    ...extra,
  };
}

interface Person {
  id: string;
  employer?: string;
  country?: string;
  year?: number;
  grants: FieldGrant[];
  suspended?: boolean;
}

function build(
  people: Person[],
  minCohort: number | null = 10,
  budgetUsed = 0,
) {
  const findMany = jest.fn(
    ({ where }: { where: { id?: string; tenant_id: string } }) =>
      Promise.resolve(
        people
          .filter((p) => (where.id ? p.id === where.id : true))
          .map((p) => ({
            id: p.id,
            full_name: `Person ${p.id.slice(-2)}`,
            graduation_year: p.year ?? 2015,
            degree_obtained: 'Science',
            current_country: p.country ?? 'GH',
            alumni_employment: p.employer
              ? [{ company_name: p.employer, industry: 'Energy' }]
              : [],
          })),
      ),
  );
  const prisma = {
    alumni: { findMany },
    mentor_offers: { findMany: jest.fn().mockResolvedValue([]) },
    alumni_directory_disclosure_policies: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          minCohort === null ? null : { min_cohort: minCohort, mode: 'DENY' },
        ),
    },
    alumni_directory_query_budgets: {
      findFirst: jest.fn().mockResolvedValue(null),
      count: jest.fn().mockResolvedValue(budgetUsed),
      createMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
  const port: AlumniFieldGrantPort = {
    discoveryRecords: jest.fn(
      (_t: string, _o: string, ids: readonly string[]) => {
        const m = new Map<string, AlumniDiscoveryRecord>();
        for (const p of people) {
          if (ids.includes(p.id))
            m.set(p.id, {
              alumniId: p.id,
              grants: p.grants,
              discoverySuspended: !!p.suspended,
            });
        }
        return Promise.resolve(m);
      },
    ),
    currentPurposeGrant: jest.fn().mockResolvedValue(null),
  };

  const svc = new AlumniDirectoryService(prisma as any, port);
  return { svc, prisma, port };
}

function cohort(n: number, extra: Partial<Person> = {}): Person[] {
  return Array.from({ length: n }, (_, i) => ({
    id: uuid(i + 1),
    employer: 'Acme',
    grants: [grant('NAME'), grant('GRADUATION_YEAR'), grant('EMPLOYER')],
    ...extra,
  }));
}

describe('AlumniDirectoryService (feature 45)', () => {
  it('FR-001 US-45.1 filters only over granted fields and returns only published fields', async () => {
    const hidden: Person = {
      id: uuid(99),
      employer: 'Acme',
      grants: [grant('NAME'), grant('EMPLOYER', { revokedAt: PAST })],
    };
    const withHidden = build([...cohort(10), hidden]);
    const without = build(cohort(10));
    const a = await withHidden.svc.search(SCOPE, 'DIRECTORY', {
      EMPLOYER: ['acme'],
    });
    const b = await without.svc.search(SCOPE, 'DIRECTORY', {
      EMPLOYER: ['acme'],
    });
    expect(a).toEqual(b);
    expect(a.data[0].fields).not.toHaveProperty('LOCATION_COUNTRY');
    expect(a.data[0].fields).not.toHaveProperty('PROGRAMME');
    // an ungranted filter field never matches anyone.
    const loc = await withHidden.svc.count(SCOPE, 'DIRECTORY', {
      LOCATION_COUNTRY: ['GH'],
    });
    expect(loc).toEqual({ disclosed: false, count: null });
    // the query carries the tenant and leaf predicates.
    const where = withHidden.prisma.alumni.findMany.mock.calls[0][0].where;
    expect(where.tenant_id).toBe('t-1');
    expect(where.students.is).toEqual({
      tenant_id: 't-1',
      organization_id: 'o-1',
    });
  });

  it('FR-002 a search over a contact point is impossible and other purposes publish nothing', async () => {
    const { svc } = build(cohort(12));
    const r = await svc.search(SCOPE, 'MENTORSHIP', {});
    expect(r).toEqual({ data: [], disclosed: false, nextCursor: null });
  });

  it('FR-003 US-45.2 a withdrawal or suspension removes the person at lookup, search and count', async () => {
    const people = cohort(10);
    const { svc } = build(people);
    await expect(
      svc.lookup(SCOPE, people[0].id, 'DIRECTORY'),
    ).resolves.toMatchObject({ profileId: people[0].id });
    people[0].grants = people[0].grants.map((g) => ({ ...g, revokedAt: PAST }));
    people[1].suspended = true;
    for (const p of [people[0], people[1]]) {
      await expect(svc.lookup(SCOPE, p.id, 'DIRECTORY')).rejects.toMatchObject({
        code: ErrorCode.ALUMNI_DIRECTORY_NOT_FOUND,
      });
    }
    await expect(svc.count(SCOPE, 'DIRECTORY', {})).resolves.toEqual({
      disclosed: false,
      count: null,
    });
    expect(() => svc.export()).toThrow(DomainException);
  });

  it('FR-004 US-45.3 cohorts below the minimum answer exactly like no match', async () => {
    const n = await build(cohort(10)).svc.search(SCOPE, 'DIRECTORY', {
      EMPLOYER: ['acme'],
    });
    expect(n.disclosed).toBe(true);
    const nMinus1 = await build(cohort(9)).svc.search(SCOPE, 'DIRECTORY', {
      EMPLOYER: ['acme'],
    });
    const none = await build([]).svc.search(SCOPE, 'DIRECTORY', {
      EMPLOYER: ['acme'],
    });
    expect(nMinus1).toEqual(none);
    expect(await build(cohort(9)).svc.count(SCOPE, 'DIRECTORY', {})).toEqual(
      await build([]).svc.count(SCOPE, 'DIRECTORY', {}),
    );
    // no configured policy denies; an invalid cursor is indistinguishable too.
    expect(
      (await build(cohort(20), null).svc.search(SCOPE, 'DIRECTORY', {}))
        .disclosed,
    ).toBe(false);
    expect(
      await build(cohort(20)).svc.search(
        SCOPE,
        'DIRECTORY',
        {},
        25,
        'garbage!',
      ),
    ).toEqual(none);
    // the differencing budget denies a new combination once spent.
    await expect(
      build(cohort(20), 10, 50).svc.count(SCOPE, 'DIRECTORY', {
        EMPLOYER: ['x'],
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.ALUMNI_DIRECTORY_BUDGET_EXHAUSTED,
    });
  });

  it('FR-004 keyset pages never encode hidden rows', async () => {
    const { svc } = build(cohort(30));
    const p1 = await svc.search(SCOPE, 'DIRECTORY', {}, 25);
    expect(p1.data).toHaveLength(25);
    const p2 = await svc.search(
      SCOPE,
      'DIRECTORY',
      {},
      25,
      p1.nextCursor ?? undefined,
    );
    expect(p2.data).toHaveLength(5);
    expect(p2.nextCursor).toBeNull();
  });
});

describe('AlumniDirectoryService spec rows (feature 45)', () => {
  it('BP-BLUEPRINT-0714-001 FR-001 grants bound to another audience or purpose publish nothing and filters never match them', async () => {
    const people = cohort(12).map((p) => ({
      ...p,
      grants: [
        grant('EMPLOYER', { audience: 'SAME_SCHOOL_ALUMNI' }),
        grant('NAME', { purpose: 'RECRUITMENT' }),
      ],
    }));
    const { svc } = build(people);
    const rows = await svc.search(SCOPE, 'DIRECTORY', {});
    expect(rows).toEqual({ data: [], disclosed: false, nextCursor: null });
    await expect(
      svc.count(SCOPE, 'DIRECTORY', { EMPLOYER: ['acme'] }),
    ).resolves.toEqual({
      disclosed: false,
      count: null,
    });
    // the same people are published under their exact audience/purpose only.
    const ok = build(cohort(12));
    const hit = await ok.svc.search(SCOPE, 'DIRECTORY', { EMPLOYER: ['acme'] });
    expect(hit.disclosed).toBe(true);
    expect(hit.data).toHaveLength(12);
    // exact match only: a substring cannot probe a value.
    const sub = await ok.svc.search(SCOPE, 'DIRECTORY', { EMPLOYER: ['acm'] });
    expect(sub).toEqual({ data: [], disclosed: false, nextCursor: null });
  });

  it('BP-BLUEPRINT-0714-001 FR-002 a person with only a contact-style or alumni-label grant is not discoverable and search never reads contact columns', async () => {
    const { svc, prisma } = build(
      cohort(12, {
        grants: [grant('NAME', { audience: 'SAME_SCHOOL_ALUMNI' })],
      }),
    );
    await expect(svc.search(SCOPE, 'DIRECTORY', {})).resolves.toMatchObject({
      data: [],
      disclosed: false,
    });
    const select = JSON.stringify(prisma.alumni.findMany.mock.calls[0][0]);
    expect(select).not.toMatch(/current_email|current_phone|is_contactable/);
  });

  it('BP-BLUEPRINT-0715-001 FR-003 a revoked field grant disappears at search, count and lookup without affecting other fields', async () => {
    const people = cohort(10);
    const { svc } = build(people);
    const before = await svc.lookup(SCOPE, people[0].id, 'DIRECTORY');
    expect(before.fields).toHaveProperty('EMPLOYER');
    people[0].grants = people[0].grants.map((g) =>
      g.field === 'EMPLOYER' ? { ...g, revokedAt: PAST } : g,
    );
    const after = await svc.lookup(SCOPE, people[0].id, 'DIRECTORY');
    expect(after.fields).not.toHaveProperty('EMPLOYER');
    expect(after.fields).toHaveProperty('NAME');
    // an employer filter no longer matches the person, so the cohort drops below the floor.
    await expect(
      svc.count(SCOPE, 'DIRECTORY', { EMPLOYER: ['acme'] }),
    ).resolves.toEqual({ disclosed: false, count: null });
    expect(() => svc.export()).toThrow(DomainException);
  });

  it('BP-BLUEPRINT-0716-001 FR-004 one cohort floor decides rows, count and cursors identically at every size boundary', async () => {
    for (const size of [0, 1, 9, 10, 11]) {
      const rows = await build(cohort(size)).svc.search(SCOPE, 'DIRECTORY', {});
      const count = await build(cohort(size)).svc.count(SCOPE, 'DIRECTORY', {});
      expect(rows.disclosed).toBe(size >= 10);
      expect(count.disclosed).toBe(size >= 10);
      expect(count.count).toBe(size >= 10 ? size : null);
      expect(rows.data.length).toBe(size >= 10 ? size : 0);
    }
    // a configured policy below the LB-08 floor is raised to the floor.
    await expect(
      build(cohort(5), 1).svc.count(SCOPE, 'DIRECTORY', {}),
    ).resolves.toEqual({ disclosed: false, count: null });
    // a repeated combination does not spend the differencing budget again.
    const seen = build(cohort(12), 10, 50);
    seen.prisma.alumni_directory_query_budgets.findFirst.mockResolvedValue({
      id: 'b',
    });
    await expect(
      seen.svc.count(SCOPE, 'DIRECTORY', { EMPLOYER: ['acme'] }),
    ).resolves.toMatchObject({ disclosed: true });
    expect(
      seen.prisma.alumni_directory_query_budgets.createMany,
    ).not.toHaveBeenCalled();
  });
});
