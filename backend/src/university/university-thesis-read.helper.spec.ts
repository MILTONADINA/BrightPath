/**
 * Feature 77 FR-035: the statements the DVC thesis reads send, and how a row
 * becomes the response. Driven through UniversityDashboardService, the service
 * the DVC routes call. The behaviour against a real database is proven in
 * university-thesis-read.postgres.integration.spec.ts.
 */
import { Test } from '@nestjs/testing';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UniversityDashboardService } from './university-dashboard.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';

const TENANT = 'tenant-1';

function context(
  organizationIds: string[] | null,
): UniversityAuthorizationContext {
  return {
    tenantId: TENANT,
    userId: 'user-1',
    roleRows: [{ role: 'deputy_vice_chancellor', organization_id: null }],
    organizationScope: {
      tenantWide: organizationIds === null,
      organizationIds: organizationIds ?? [],
    },
  };
}

function row(overrides: Record<string, unknown> = {}) {
  return {
    project_id: 'p1',
    title: 'Soil moisture',
    first_name: 'Ada',
    last_name: 'Learner',
    submitted_at: new Date('2026-03-04T22:30:00Z'),
    policy_zone: null,
    tenant_zone: 'Africa/Nairobi',
    has_result: false,
    has_examiner: false,
    ...overrides,
  };
}

describe('FR-035 thesis reads', () => {
  const queryRaw = jest.fn<Promise<unknown>, [Prisma.Sql]>();
  const count = jest.fn().mockResolvedValue(0);
  const legacy = { count: jest.fn(), findMany: jest.fn() };
  let rows: ReturnType<typeof row>[] = [];
  let total = 0;
  let service: UniversityDashboardService;

  const statements = () => queryRaw.mock.calls.map(([statement]) => statement);

  beforeEach(async () => {
    jest.clearAllMocks();
    rows = [];
    total = 0;
    legacy.count.mockResolvedValue(0);
    legacy.findMany.mockResolvedValue([]);
    queryRaw.mockImplementation((statement) =>
      Promise.resolve(statement.sql.includes('count(*)') ? [{ total }] : rows),
    );
    const module = await Test.createTestingModule({
      providers: [
        UniversityDashboardService,
        {
          provide: PrismaService,
          useValue: {
            $queryRaw: queryRaw,
            thesis_submissions: legacy,
            faculties: { count },
            academic_departments: { count },
            research_projects: { count },
          },
        },
      ],
    }).compile();
    service = module.get(UniversityDashboardService);
  });

  it.each([
    [{}, 'submitted'],
    [{ has_examiner: true }, 'under_review'],
    [{ has_examiner: true, has_result: true }, 'result_issued'],
    [{ has_result: true }, 'result_issued'],
  ])('derives the status from recorded facts %j', async (facts, status) => {
    rows = [row(facts)];
    await expect(service.getThesisSubmissions(context(null))).resolves.toEqual([
      {
        id: 'p1',
        title: 'Soil moisture',
        status,
        submission_date: '2026-03-05',
        students: { first_name: 'Ada', last_name: 'Learner' },
      },
    ]);
  });

  it('gives the calendar day in the school time zone', async () => {
    rows = [row({ tenant_zone: 'America/Chicago' })];
    const [thesis] = await service.getThesisSubmissions(context(null));
    expect(thesis.submission_date).toBe('2026-03-04');
  });

  it.each([
    ['the school zone', 'Africa/Nairobi', 'America/Chicago', '2026-03-05'],
    ['the tenant zone', 'Foo/Bar', 'America/Chicago', '2026-03-04'],
    ['the tenant zone', null, 'Africa/Nairobi', '2026-03-05'],
    ['UTC', 'Foo/Bar', 'Not/AZone', '2026-03-04'],
    ['UTC', null, 'Foo/Bar', '2026-03-04'],
  ])(
    'dates a thesis in %s when stored zones are %s and %s',
    async (_used, schoolZone, tenantZone, day) => {
      rows = [
        row({
          policy_zone: schoolZone,
          tenant_zone: tenantZone,
          // What a single coalesced column would hand back: it must be unused.
          time_zone: schoolZone ?? tenantZone,
        }),
      ];
      const [thesis] = await service.getThesisSubmissions(context(null));
      expect(thesis.submission_date).toBe(day);
    },
  );

  it('reads theses of the tenant only, never the old table', async () => {
    await service.getThesisSubmissions(context(null));
    const [statement] = statements();
    expect(statement?.sql).toContain('public.research_thesis_submissions');
    expect(statement?.sql).toContain('s.tenant_id = ');
    expect(statement?.sql).not.toContain('organization_id = ANY');
    expect(statement?.values).toEqual(expect.arrayContaining([TENANT, 100, 0]));
    expect(legacy.findMany).not.toHaveBeenCalled();
  });

  it('bounds every statement by the schools of a school-scoped caller', async () => {
    await service.getThesisSubmissions(context(['uni-a']));
    await service.getDVCStats(context(['uni-a']));
    await service.getDVCPending(context(['uni-a']), 'thesis', {});
    expect(statements()).toHaveLength(5);
    for (const statement of statements()) {
      expect(statement.sql).toContain('pg.organization_id = ANY');
      expect(statement.values).toContainEqual(['uni-a']);
      expect(statement.values).toContain(TENANT);
    }
  });

  it('counts theses once and leaves decided ones out of pending', async () => {
    total = 7;
    const stats = await service.getDVCStats(context(null));
    expect(stats.thesisSubmissions).toBe(7);
    expect(stats.pendingTheses).toBe(7);
    const [all, waiting] = statements();
    expect(all?.sql).toContain('s.version = 1');
    expect(all?.sql).not.toContain('NOT EXISTS');
    expect(waiting?.sql).toContain('s.version = 1');
    expect(waiting?.sql).toContain('NOT EXISTS');
    expect(legacy.count).not.toHaveBeenCalled();
  });

  it('pages the pending queue with the requested window and total', async () => {
    total = 26;
    rows = [row()];
    const result = await service.getDVCPending(context(null), 'thesis', {
      page: 2,
      limit: 25,
    });
    expect(result.meta).toEqual({
      page: 2,
      limit: 25,
      total: 26,
      hasMore: false,
    });
    expect(result.items).toEqual([
      expect.objectContaining({ id: 'p1', status: 'submitted' }),
    ]);
    const [list] = statements();
    expect(list?.sql).toContain('NOT EXISTS');
    expect(list?.values).toEqual(expect.arrayContaining([25, 25]));
  });
});
