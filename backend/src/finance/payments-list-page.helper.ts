import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import type { PaymentsQueryDto } from './dto/payments-query.dto';
import { buildCreatedAtRange, csv } from './payments-scope.util';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { paymentOrganizationWhere } from './finance-organization-scope.helper';

const STUDENT_SELECT = {
  id: true,
  first_name: true,
  last_name: true,
  admission_number: true,
} as const;

export async function findPaymentsList(
  prisma: PrismaService,
  userId: string,
  query: PaymentsQueryDto,
  paginated: boolean,
  actorScope?: ActorOrganizationScope,
) {
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  const limit = paginated
    ? Math.min(Math.max(1, Number(query.limit) || 25), 100)
    : 100;
  if (!profile?.tenant_id) {
    return paginated
      ? {
          data: [],
          meta: { total: 0, limit, hasMore: false, nextCursor: null },
        }
      : [];
  }

  const where: Prisma.paymentsWhereInput = {
    tenant_id: profile.tenant_id,
    deleted_at: null,
    ...paymentOrganizationWhere(actorScope),
    ...(query.student_id ? { student_id: query.student_id } : {}),
    ...(query.status ? { status: csv(query.status) } : {}),
    ...(query.method ? { payment_method: csv(query.method) } : {}),
  };
  const createdAt = await buildCreatedAtRange(
    prisma,
    profile.tenant_id,
    query.start_date,
    query.end_date,
  );
  if (createdAt) where.created_at = createdAt;
  const cursor = decodeCreatedAtCursor(query.after);
  const rows = await prisma.payments.findMany({
    where,
    ...(paginated ? createdAtCursorArgs(cursor) : {}),
    take: paginated ? limit + 1 : limit,
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    include: { students: { select: STUDENT_SELECT }, invoices: true },
  });
  if (!paginated) return rows;
  const total = await prisma.payments.count({ where });
  return toCursorPage(rows, limit, total);
}
