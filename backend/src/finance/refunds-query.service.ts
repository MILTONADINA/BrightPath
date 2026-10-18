import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { assertScopedUuidPaginationAnchor } from '../common/scoped-pagination-anchor.helper';
import { refundOrganizationWhere } from './finance-organization-scope.helper';
import {
  assertSameReportGeneration,
  decodeReportGenerationCursor,
  toGenerationBoundPage,
} from './report-generation-cursor.helper';
import { refundListGeneration } from './refund-list-generation.helper';
import {
  assertRefundCohortRelationIntegrity,
  stripRefundPaymentRelationIdentity,
} from './refund-relation-identity.helper';

function scopedRefundWhere(
  tenantId: string,
  actorScope?: ActorOrganizationScope,
): Prisma.refundsWhereInput {
  const organizationWhere = refundOrganizationWhere(actorScope, tenantId);
  return {
    tenant_id: tenantId,
    deleted_at: null,
    AND: [
      { payments: { is: { tenant_id: tenantId } } },
      { students: { is: { tenant_id: tenantId } } },
      ...(Object.keys(organizationWhere).length ? [organizationWhere] : []),
    ],
  };
}

@Injectable()
export class RefundsQueryService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * List refunds for a tenant with optional filters and pagination.
   */
  async findAll(
    tenantId: string,
    filters?: { status?: string; take?: number; after?: string },
    actorScope?: ActorOrganizationScope,
  ) {
    const where = scopedRefundWhere(tenantId, actorScope);

    if (filters?.status) {
      if (filters.status.includes(',')) {
        where.status = { in: filters.status.split(',') };
      } else {
        where.status = filters.status;
      }
    }

    const limit = Math.min(Math.max(1, filters?.take ?? 25), 100);
    const cursor = decodeReportGenerationCursor(filters?.after);
    return this.prisma.$transaction(
      async (tx) => {
        await assertScopedUuidPaginationAnchor(
          cursor,
          (id) =>
            tx.refunds.findFirst({
              where: { ...where, id },
              select: { id: true },
            }),
          'Invalid refund pagination cursor',
        );
        await assertRefundCohortRelationIntegrity(
          tx,
          tenantId,
          filters?.status,
          actorScope,
        );
        const generation = await refundListGeneration(
          tx,
          tenantId,
          filters?.status,
          actorScope,
        );
        assertSameReportGeneration(cursor, generation);
        const [rows, total] = await Promise.all([
          tx.refunds.findMany({
            where,
            ...(cursor ? { cursor: { id: cursor.id }, skip: 0 } : {}),
            take: limit + 1,
            orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
            include: {
              payments: {
                select: {
                  id: true,
                  receipt_number: true,
                  amount: true,
                  payment_method: true,
                  payment_date: true,
                  status: true,
                  student_id: true,
                },
              },
              students: {
                select: {
                  id: true,
                  first_name: true,
                  last_name: true,
                  admission_number: true,
                },
              },
            },
          }),
          tx.refunds.count({ where }),
        ]);
        const publicRows = rows.map(stripRefundPaymentRelationIdentity);
        return toGenerationBoundPage(publicRows, limit, total, generation);
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
        timeout: 10_000,
      },
    );
  }

  /**
   * Get a single refund by ID, scoped to tenant.
   */
  async findOne(
    id: string,
    tenantId: string,
    actorScope?: ActorOrganizationScope,
  ) {
    const refund = await this.prisma.$transaction(
      async (tx) => {
        await assertRefundCohortRelationIntegrity(
          tx,
          tenantId,
          undefined,
          actorScope,
          id,
        );
        return tx.refunds.findFirst({
          where: { ...scopedRefundWhere(tenantId, actorScope), id },
          include: {
            payments: {
              select: {
                id: true,
                receipt_number: true,
                amount: true,
                payment_method: true,
                payment_date: true,
                status: true,
                student_id: true,
              },
            },
            students: {
              select: {
                id: true,
                first_name: true,
                last_name: true,
                admission_number: true,
              },
            },
            users_refunds_requested_byTousers: {
              select: { id: true, email: true },
            },
            users_refunds_approved_byTousers: {
              select: { id: true, email: true },
            },
          },
        });
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
        timeout: 10_000,
      },
    );

    if (!refund) throw new NotFoundException('Refund not found');
    return stripRefundPaymentRelationIdentity(refund);
  }
}
