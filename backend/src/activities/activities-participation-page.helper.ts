import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import { participationOrganizationWhere } from './activities-participation-scope.helper';
import { ACTIVITIES_OPERATOR_ROLES } from './activities-access';

export interface ParticipationListFilters {
  activityId?: string;
  studentId?: string;
  status?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export async function listActivityParticipation(
  prisma: PrismaService,
  tenantId: string,
  filters: ParticipationListFilters = {},
  actorUserId: string,
) {
  const page = Math.max(filters.page ?? 1, 1);
  const limit = Math.min(Math.max(filters.limit ?? 25, 1), 100);
  const search = filters.search?.trim();
  const where: Prisma.activity_participationWhereInput = {
    tenant_id: tenantId,
    ...(await participationOrganizationWhere(
      prisma,
      tenantId,
      actorUserId,
      ACTIVITIES_OPERATOR_ROLES,
    )),
  };
  if (filters.activityId) where.activity_id = filters.activityId;
  if (filters.studentId) where.student_id = filters.studentId;
  if (filters.status) where.status = filters.status;
  if (search) {
    where.OR = [
      { students: { first_name: { contains: search, mode: 'insensitive' } } },
      { students: { last_name: { contains: search, mode: 'insensitive' } } },
      {
        students: {
          admission_number: { contains: search, mode: 'insensitive' },
        },
      },
      {
        students: {
          profiles: {
            full_name: { contains: search, mode: 'insensitive' },
          },
        },
      },
    ];
  }

  const [data, total] = await Promise.all([
    prisma.activity_participation.findMany({
      where,
      select: {
        id: true,
        activity_id: true,
        student_id: true,
        academic_year_id: true,
        role: true,
        status: true,
        joined_date: true,
        left_date: true,
        tenant_id: true,
        students: { select: STUDENT_IDENTITY_SELECT },
      },
      orderBy: [{ joined_date: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.activity_participation.count({ where }),
  ]);

  return {
    data,
    meta: { total, page, limit, hasMore: page * limit < total },
  };
}
