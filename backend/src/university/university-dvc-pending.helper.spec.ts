import { dvcPendingPage } from './university-dvc-pending.helper';

const TENANT_WIDE = { tenantWide: true, organizationIds: [] };

describe('DVC pending approval pagination', () => {
  it('reaches pending research beyond the first page with an authoritative total', async () => {
    const prisma = {
      research_projects: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'r51',
            title: 'Page three',
            status: 'pending',
            proposal_date: null,
            submission_date: null,
          },
        ]),
        count: jest.fn().mockResolvedValue(51),
      },
    } as any;

    const result = await dvcPendingPage(
      prisma,
      'tenant-1',
      'research',
      {
        page: 3,
        limit: 25,
      },
      TENANT_WIDE,
    );

    expect(result.meta).toEqual({
      page: 3,
      limit: 25,
      total: 51,
      hasMore: false,
    });
    expect(result.items[0].id).toBe('r51');
    expect(prisma.research_projects.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: 'tenant-1',
          status: { in: ['pending', 'submitted', 'under_review'] },
        },
        skip: 50,
        take: 25,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      }),
    );
  });

  it('pages theses from the research submissions of the same tenant', async () => {
    const prisma = {
      thesis_submissions: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
      $queryRaw: jest
        .fn()
        .mockResolvedValueOnce([
          {
            project_id: 't26',
            title: 'Thesis page two',
            first_name: 'Ada',
            last_name: 'Learner',
            submitted_at: new Date('2026-03-04T09:00:00Z'),
            policy_zone: null,
            tenant_zone: 'Africa/Nairobi',
            has_result: false,
            has_examiner: false,
          },
        ])
        .mockResolvedValueOnce([{ total: 26 }]),
    } as any;
    const result = await dvcPendingPage(
      prisma,
      'tenant-2',
      'thesis',
      {
        page: 2,
        limit: 25,
      },
      TENANT_WIDE,
    );
    expect(result.items[0]?.id).toBe('t26');
    expect(result.meta.total).toBe(26);
    expect(prisma.$queryRaw.mock.calls[1][0].values).toContain('tenant-2');
    expect(prisma.thesis_submissions.count).not.toHaveBeenCalled();
  });
});

describe('SEC-F8-SIB-6 DVC pending queues are bounded to the caller university', () => {
  const SCHOOL_A = { tenantWide: false, organizationIds: ['uni-a'] };
  // FR-022, BM-050: a project's school is its current programme's school.
  const ownSchool = {
    tenant_id: 't1',
    students: { tenant_id: 't1' },
    programs: { tenant_id: 't1', organization_id: { in: ['uni-a'] } },
  };

  it('SEC-F8-SIB-6 a school-scoped DVC sees only theses of its own school', async () => {
    const prisma = {
      thesis_submissions: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
      $queryRaw: jest
        .fn()
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([{ total: 0 }]),
    } as any;
    await dvcPendingPage(prisma, 't1', 'thesis', {}, SCHOOL_A);
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(2);
    for (const [statement] of prisma.$queryRaw.mock.calls) {
      expect(statement.sql).toContain('pg.organization_id = ANY');
      expect(statement.values).toContainEqual(['uni-a']);
    }
  });

  it('SEC-F8-SIB-6 a school-scoped DVC sees only research projects of its own school', async () => {
    const prisma = {
      research_projects: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
    } as any;
    await dvcPendingPage(prisma, 't1', 'research', {}, SCHOOL_A);
    expect(
      prisma.research_projects.findMany.mock.calls[0][0].where
        .student_program_enrollments,
    ).toEqual(ownSchool);
  });
});
