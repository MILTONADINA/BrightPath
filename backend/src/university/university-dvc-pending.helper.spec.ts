import { dvcPendingPage } from './university-dvc-pending.helper';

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

    const result = await dvcPendingPage(prisma, 'tenant-1', 'research', {
      page: 3,
      limit: 25,
    });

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

  it('keeps thesis pagination on the same tenant and status scope', async () => {
    const prisma = {
      thesis_submissions: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ id: 't26', title: 'Thesis page two' }]),
        count: jest.fn().mockResolvedValue(26),
      },
    } as any;
    const result = await dvcPendingPage(prisma, 'tenant-2', 'thesis', {
      page: 2,
      limit: 25,
    });
    expect(result.items[0].id).toBe('t26');
    expect(result.meta.total).toBe(26);
    expect(prisma.thesis_submissions.count).toHaveBeenCalledWith({
      where: {
        tenant_id: 'tenant-2',
        status: { in: ['pending', 'submitted', 'under_review'] },
      },
    });
  });
});
