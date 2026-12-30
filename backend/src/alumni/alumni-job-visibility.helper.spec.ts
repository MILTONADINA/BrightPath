import {
  findVisiblePosting,
  listVisibleJobs,
  visiblePostingWhere,
} from './alumni-job-visibility.helper';

const T = 'tenant-1';
const NOW = new Date('2026-11-12T10:00:00Z');
const actor = { tenantId: T, userId: 'u1' } as never;

const row = (over: Record<string, unknown> = {}) => ({
  id: 'job-1',
  title: 'Engineer',
  company: 'Acme',
  description: 'd',
  organization_id: 'org-1',
  poster_verified: true,
  moderation_state: 'APPROVED',
  expires_at: new Date('2027-01-01T00:00:00Z'),
  destination_result: 'VALID',
  audience_graduation_years: [2020],
  audience_programme_ids: ['p1'],
  ...over,
});
const make = (viewer: unknown, flag = true) => {
  const prisma = {
    alumni_job_postings: {
      findMany: jest.fn(async (): Promise<unknown[]> => []),
      findFirst: jest.fn(async (): Promise<unknown> => null),
    },
  };
  return {
    prisma,
    deps: {
      prisma,
      ports: {
        flagEnabled: jest.fn(async () => flag),
        viewerAudience: jest.fn(async () => viewer),
      },
    } as never,
  };
};

describe('alumni job visibility', () => {
  it('visiblePostingWhere scopes tenant and leaf school and never widens with no audience facts', () => {
    const where = visiblePostingWhere(
      T,
      { organization_id: 'org-1', graduation_year: null, programme_ids: [] },
      NOW,
    );
    expect(where).toMatchObject({
      tenant_id: T,
      organization_id: 'org-1',
      moderation_state: 'APPROVED',
      poster_verified: true,
    });
    expect(where.OR).toEqual([{ id: { in: [] } }]);
  });

  it('visiblePostingWhere adds graduation year and programme audience clauses', () => {
    const where = visiblePostingWhere(
      T,
      {
        organization_id: 'org-1',
        graduation_year: 2020,
        programme_ids: ['p1'],
      },
      NOW,
    );
    expect(where.OR).toEqual([
      { audience_graduation_years: { has: 2020 } },
      { audience_programme_ids: { hasSome: ['p1'] } },
    ]);
  });

  it('listVisibleJobs returns an empty page without querying when no viewer audience derives', async () => {
    const { prisma, deps } = make(null);
    expect(await listVisibleJobs(deps, actor, {} as never, NOW)).toEqual({
      items: [],
      next_cursor: null,
    });
    expect(prisma.alumni_job_postings.findMany).not.toHaveBeenCalled();
  });

  it('listVisibleJobs is refused when the flag is off', async () => {
    const { deps } = make(
      { organization_id: 'org-1', graduation_year: 2020, programme_ids: [] },
      false,
    );
    await expect(
      listVisibleJobs(deps, actor, {} as never, NOW),
    ).rejects.toMatchObject({ message: 'This operation is not available' });
  });

  it('listVisibleJobs paginates with a cursor, a year filter and a clamped limit', async () => {
    const { prisma, deps } = make({
      organization_id: 'org-1',
      graduation_year: 2020,
      programme_ids: [],
    });
    prisma.alumni_job_postings.findMany.mockResolvedValue([
      row({ id: 'a' }),
      row({ id: 'b' }),
    ]);
    const out = await listVisibleJobs(
      deps,
      actor,
      { limit: 1, graduation_year: 2020, cursor: 'z' } as never,
      NOW,
    );
    expect(out.items.map((i) => i.id)).toEqual(['a']);
    expect(out.next_cursor).toBe('a');
    const args = (prisma.alumni_job_postings.findMany.mock.calls as any)[0][0];
    expect(args.take).toBe(2);
    expect(args.where.AND[1]).toEqual({
      audience_graduation_years: { has: 2020 },
    });
    expect(args.where.AND[2]).toEqual({ id: { gt: 'z' } });
    expect(args.where.AND[0]).toMatchObject({
      tenant_id: T,
      organization_id: 'org-1',
    });
  });

  it('findVisiblePosting answers 404 when the viewer, the row or the audience is missing', async () => {
    await expect(
      findVisiblePosting(make(null).deps, actor, 'job-1', NOW),
    ).rejects.toMatchObject({ message: 'Posting not found' });
    const noRow = make({
      organization_id: 'org-1',
      graduation_year: 2020,
      programme_ids: [],
    });
    await expect(
      findVisiblePosting(noRow.deps, actor, 'job-1', NOW),
    ).rejects.toMatchObject({ message: 'Posting not found' });
    expect(
      (noRow.prisma.alumni_job_postings.findFirst.mock.calls as any)[0][0]
        .where,
    ).toEqual({ id: 'job-1', tenant_id: T, organization_id: 'org-1' });
    const wrong = make({
      organization_id: 'org-1',
      graduation_year: 1999,
      programme_ids: [],
    });
    wrong.prisma.alumni_job_postings.findFirst.mockResolvedValue(row());
    await expect(
      findVisiblePosting(wrong.deps, actor, 'job-1', NOW),
    ).rejects.toMatchObject({ message: 'Posting not found' });
  });

  it('findVisiblePosting 404s without a signal for an expired posting and returns row and viewer when visible', async () => {
    const viewer = {
      organization_id: 'org-1',
      graduation_year: 2020,
      programme_ids: [],
    };
    const expired = make(viewer);
    expired.prisma.alumni_job_postings.findFirst.mockResolvedValue(
      row({ expires_at: new Date('2026-01-01T00:00:00Z') }),
    );
    await expect(
      findVisiblePosting(expired.deps, actor, 'job-1', NOW),
    ).rejects.toMatchObject({ message: 'Posting not found' });
    const ok = make(viewer);
    ok.prisma.alumni_job_postings.findFirst.mockResolvedValue(row());
    const out = await findVisiblePosting(ok.deps, actor, 'job-1', NOW);
    expect(out.viewer).toBe(viewer);
    expect(out.row.id).toBe('job-1');
  });
});
