import { PrismaService } from '../prisma/prisma.service';
import type { DVCPendingQueryDto } from './dto/dvc-pending-query.dto';

const PENDING_STATUSES = ['pending', 'submitted', 'under_review'];

export async function dvcPendingPage(
  prisma: PrismaService,
  tenantId: string,
  kind: 'research' | 'thesis',
  query: DVCPendingQueryDto,
) {
  const page = query.page ?? 1;
  const limit = query.limit ?? 25;
  const where = { tenant_id: tenantId, status: { in: PENDING_STATUSES } };
  const skip = (page - 1) * limit;

  if (kind === 'research') {
    const [rows, total] = await Promise.all([
      prisma.research_projects.findMany({
        where,
        select: {
          id: true,
          title: true,
          status: true,
          proposal_date: true,
          submission_date: true,
        },
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        skip,
        take: limit,
      }),
      prisma.research_projects.count({ where }),
    ]);
    return {
      items: rows.map((row) => ({
        ...row,
        start_date: row.proposal_date,
        end_date: row.submission_date,
      })),
      meta: { page, limit, total, hasMore: page * limit < total },
    };
  }

  const [items, total] = await Promise.all([
    prisma.thesis_submissions.findMany({
      where,
      include: { students: { select: { first_name: true, last_name: true } } },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      skip,
      take: limit,
    }),
    prisma.thesis_submissions.count({ where }),
  ]);
  return { items, meta: { page, limit, total, hasMore: page * limit < total } };
}
