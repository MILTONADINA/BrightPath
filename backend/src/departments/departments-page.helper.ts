import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DEPARTMENTS_UNAPPLIED_OMIT } from '../common/pending-schema.helper';
import { DepartmentsQueryDto } from './dto/departments-query.dto';

export async function findDepartmentPage(
  prisma: PrismaService,
  tenantId: string,
  query: DepartmentsQueryDto,
) {
  const page = query.page ?? 1;
  const limit = query.limit ?? 25;
  const where: Prisma.departmentsWhereInput = {
    tenant_id: tenantId,
    ...(query.schoolId && { organization_id: query.schoolId }),
    ...(query.name && {
      name: { equals: query.name, mode: 'insensitive' },
    }),
  };
  const [total, withHeads, data] = await prisma.$transaction([
    prisma.departments.count({ where }),
    prisma.departments.count({
      where: { ...where, head_of_department_id: { not: null } },
    }),
    prisma.departments.findMany({
      where,
      omit: DEPARTMENTS_UNAPPLIED_OMIT,
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  return {
    data,
    meta: { total, page, limit, hasMore: page * limit < total },
    summary: { total, withHeads, vacant: total - withHeads },
  };
}
