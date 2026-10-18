import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

function pageBounds(page?: number, limit?: number) {
  return {
    page: Math.max(1, page ?? 1),
    limit: Math.min(100, Math.max(1, limit ?? 25)),
  };
}

function meta(total: number, page: number, limit: number) {
  return { total, page, limit, hasMore: page * limit < total };
}

export async function findIncidentPage(
  prisma: PrismaService,
  where: Prisma.behavior_incidentsWhereInput,
  requestedPage?: number,
  requestedLimit?: number,
) {
  const { page, limit } = pageBounds(requestedPage, requestedLimit);
  const [data, total] = await Promise.all([
    prisma.behavior_incidents.findMany({
      where,
      include: {
        students: {
          select: {
            id: true,
            first_name: true,
            last_name: true,
            admission_number: true,
          },
        },
        users: { select: { id: true, first_name: true, last_name: true } },
        discipline_actions: true,
      },
      orderBy: [{ incident_date: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.behavior_incidents.count({ where }),
  ]);
  return { data, meta: meta(total, page, limit) };
}

export async function findHearingPage(
  prisma: PrismaService,
  where: Prisma.disciplinary_hearingsWhereInput,
  requestedPage?: number,
  requestedLimit?: number,
) {
  const { page, limit } = pageBounds(requestedPage, requestedLimit);
  const [data, total] = await Promise.all([
    prisma.disciplinary_hearings.findMany({
      where,
      include: {
        behavior_incidents: {
          include: {
            students: {
              select: {
                id: true,
                first_name: true,
                last_name: true,
                admission_number: true,
              },
            },
          },
        },
      },
      orderBy: [{ hearing_date: 'asc' }, { id: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.disciplinary_hearings.count({ where }),
  ]);
  return { data, meta: meta(total, page, limit) };
}

export async function findSanctionPage(
  prisma: PrismaService,
  where: Prisma.disciplinary_sanctionsWhereInput,
  requestedPage?: number,
  requestedLimit?: number,
) {
  const { page, limit } = pageBounds(requestedPage, requestedLimit);
  const [data, total] = await Promise.all([
    prisma.disciplinary_sanctions.findMany({
      where,
      include: {
        students: {
          select: {
            id: true,
            first_name: true,
            last_name: true,
            admission_number: true,
          },
        },
        behavior_incidents: true,
      },
      orderBy: [{ start_date: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.disciplinary_sanctions.count({ where }),
  ]);
  return { data, meta: meta(total, page, limit) };
}
