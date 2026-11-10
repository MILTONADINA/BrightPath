import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import { PrismaService } from '../prisma/prisma.service';
import { formatStudentName } from '../students/student-name.helper';
import { studentOrganizationWhere } from './finance-organization-scope.helper';

export interface BasicStudentPageRequest {
  limit?: number;
  after?: string;
}

const mapRow = (row: {
  id: string;
  admission_number: string | null;
  first_name: string;
  last_name: string | null;
  profiles: { full_name: string | null } | null;
}) => ({
  id: row.id,
  admission_number: row.admission_number,
  profiles: {
    full_name:
      row.profiles?.full_name ??
      formatStudentName(row.first_name, row.last_name),
  },
});

export async function listBasicStudents(
  prisma: PrismaService,
  userId: string,
  actorScope?: ActorOrganizationScope,
  request?: BasicStudentPageRequest,
) {
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  const paginated = request !== undefined;
  const limit = paginated
    ? Math.min(Math.max(1, Number(request.limit) || 100), 100) // justified: bounded pagination count, never money.
    : 2000;
  if (!profile?.tenant_id) {
    return paginated
      ? {
          data: [],
          meta: { total: 0, limit, hasMore: false, nextCursor: null },
        }
      : [];
  }
  const where = {
    tenant_id: profile.tenant_id,
    deleted_at: null,
    ...studentOrganizationWhere(actorScope, profile.tenant_id),
  };
  const rows = await prisma.students.findMany({
    where,
    select: {
      id: true,
      admission_number: true,
      first_name: true,
      last_name: true,
      created_at: true,
      profiles: { select: { full_name: true } },
    },
    orderBy: [{ last_name: 'asc' }, { first_name: 'asc' }, { id: 'asc' }],
    take: paginated ? limit + 1 : limit,
    ...createdAtCursorArgs(decodeCreatedAtCursor(request?.after)),
  });
  if (!paginated) return rows.map(mapRow);
  const total = await prisma.students.count({ where });
  const page = toCursorPage(rows, limit, total);
  return { ...page, data: page.data.map(mapRow) };
}
