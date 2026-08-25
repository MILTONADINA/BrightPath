import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import { PaymentsQueryDto } from './dto/payments-query.dto';
import { buildCreatedAtRange, csv } from './payments-scope.util';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { paymentOrganizationWhere } from './finance-organization-scope.helper';

const EXPORT_STUDENT_SELECT = {
  id: true,
  first_name: true,
  last_name: true,
  admission_number: true,
} as const;

@Injectable()
export class PaymentsExportQueryService {
  constructor(private readonly prisma: PrismaService) {}

  async findPage(
    userId: string,
    query: PaymentsQueryDto,
    actorScope?: ActorOrganizationScope,
  ) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    const limit = Math.min(Math.max(1, Number(query.limit) || 100), 100);
    if (!profile?.tenant_id) {
      return {
        data: [],
        meta: { total: 0, limit, hasMore: false, nextCursor: null },
      };
    }

    const where: Prisma.paymentsWhereInput = {
      tenant_id: profile.tenant_id,
      deleted_at: null,
      ...paymentOrganizationWhere(actorScope),
    };
    if (query.student_id) where.student_id = query.student_id;
    if (query.status) where.status = csv(query.status);
    if (query.method) where.payment_method = csv(query.method);
    const createdAt = await buildCreatedAtRange(
      this.prisma,
      profile.tenant_id,
      query.start_date,
      query.end_date,
    );
    if (createdAt) where.created_at = createdAt;

    const cursor = decodeCreatedAtCursor(query.after);
    const [rows, total] = await Promise.all([
      this.prisma.payments.findMany({
        where,
        ...createdAtCursorArgs(cursor),
        take: limit + 1,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        include: {
          students: { select: EXPORT_STUDENT_SELECT },
          invoices: { select: { invoice_number: true } },
        },
      }),
      this.prisma.payments.count({ where }),
    ]);
    return toCursorPage(rows, limit, total);
  }
}
