import { Prisma } from '@prisma/client';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import { PrismaService } from '../prisma/prisma.service';

export async function listStatementStudentsPage(
  prisma: PrismaService,
  tenantId: string,
  limit: number,
  after?: string,
) {
  const safeLimit = Math.min(Math.max(1, Number(limit) || 100), 100); // justified: bounded pagination count, never money.
  const baseWhere: Prisma.studentsWhereInput = {
    tenant_id: tenantId,
    deleted_at: null,
  };
  const cursor = decodeCreatedAtCursor(after);
  const [rows, total] = await Promise.all([
    prisma.students.findMany({
      where: baseWhere,
      ...createdAtCursorArgs(cursor),
      select: {
        id: true,
        admission_number: true,
        organization_id: true,
        first_name: true,
        last_name: true,
        created_at: true,
        profiles: {
          select: { full_name: true, email: true },
        },
      },
      orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
      take: safeLimit + 1,
    }),
    prisma.students.count({ where: baseWhere }),
  ]);
  const page = toCursorPage(rows, safeLimit, total);
  return {
    data: page.data.map((row) => ({
      id: row.id,
      admission_number: row.admission_number,
      profiles: {
        full_name:
          row.profiles?.full_name ?? `${row.first_name} ${row.last_name}`,
        email: row.profiles?.email ?? '',
        school_id: row.profiles ? row.organization_id : null,
      },
    })),
    meta: page.meta,
  };
}
