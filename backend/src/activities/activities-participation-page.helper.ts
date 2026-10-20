import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import { participationOrganizationWhere } from './activities-participation-scope.helper';
import { ACTIVITIES_OPERATOR_ROLES } from './activities-access';
import { findAcademicIdPage } from '../academic/academic-id-page.helper';

export interface ParticipationListFilters {
  activityId?: string;
  studentId?: string;
  status?: string;
  search?: string;
  /** Page size, clamped to 1..100. */
  limit?: number;
  /** Keyset cursor: the `meta.nextCursor` of the previous page. */
  after?: string;
}

export async function listActivityParticipation(
  prisma: PrismaService,
  tenantId: string,
  filters: ParticipationListFilters,
  actorUserId: string,
) {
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

  return findAcademicIdPage({
    where,
    query: filters,
    find: (args) =>
      prisma.activity_participation.findMany({
        ...args,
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
      }),
    count: (w) => prisma.activity_participation.count({ where: w }),
  });
}
