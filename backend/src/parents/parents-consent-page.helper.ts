import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import { ParentConsentPageQueryDto } from './dto/parent-consent-page-query.dto';

export async function loadParentConsentPage(
  prisma: PrismaService,
  tenantId: string,
  parentId: string,
  query: ParentConsentPageQueryDto,
  organizationIds?: string[],
) {
  const limit = Math.min(Math.max(query.limit ?? 100, 1), 100);
  const where: Prisma.parental_consentsWhereInput = {
    tenant_id: tenantId,
    parent_id: parentId,
    ...(query.studentId ? { student_id: query.studentId } : {}),
    ...(organizationIds
      ? { students: { organization_id: { in: organizationIds } } }
      : {}),
  };
  const [rows, total] = await Promise.all([
    prisma.parental_consents.findMany({
      where,
      include: { students: { select: { first_name: true, last_name: true } } },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...createdAtCursorArgs(decodeCreatedAtCursor(query.after)),
    }),
    prisma.parental_consents.count({ where }),
  ]);
  const mapped = rows.map(({ students, ...record }) => ({
    ...record,
    student: students,
  }));
  return toCursorPage(mapped, limit, total);
}
