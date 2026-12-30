import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DEPARTMENTS_UNAPPLIED_OMIT } from '../common/pending-schema.helper';
import { DepartmentsQueryDto } from './dto/departments-query.dto';
import {
  DepartmentLeafScope,
  departmentScopeWhere,
} from './department-scope.helper';
import { exactInsensitive } from '../common/exact-identifier.helper';

export async function findDepartmentPage(
  prisma: PrismaService,
  scope: DepartmentLeafScope,
  query: DepartmentsQueryDto,
) {
  const page = query.page ?? 1;
  const limit = Math.min(query.limit ?? 25, 100);
  const where: Prisma.departmentsWhereInput = {
    // Feature 13 FR-002: tenant AND granted leaves; the caller narrows the
    // scope to `query.schoolId` (404 outside it) before reaching here.
    ...departmentScopeWhere(scope),
    ...(query.name && {
      name: exactInsensitive(query.name),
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
