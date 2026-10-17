import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export async function findActivitySessionPage(
  prisma: PrismaService,
  where: Prisma.activity_sessionsWhereInput,
  page: number,
  limit: number,
) {
  const [data, total] = await Promise.all([
    prisma.activity_sessions.findMany({
      where,
      include: {
        extra_curricular_activities: true,
        activity_session_attendance: { orderBy: { student_id: 'asc' } },
      },
      orderBy: [{ session_date: 'asc' }, { id: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.activity_sessions.count({ where }),
  ]);

  return {
    data,
    meta: { total, page, limit, hasMore: page * limit < total },
  };
}
