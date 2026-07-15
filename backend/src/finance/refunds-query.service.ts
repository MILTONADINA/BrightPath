import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class RefundsQueryService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * List refunds for a tenant with optional filters and pagination.
   */
  async findAll(
    tenantId: string,
    filters?: { status?: string; skip?: number; take?: number },
  ) {
    const where: Prisma.refundsWhereInput = {
      tenant_id: tenantId,
      deleted_at: null,
    };

    if (filters?.status) {
      if (filters.status.includes(',')) {
        where.status = { in: filters.status.split(',') };
      } else {
        where.status = filters.status;
      }
    }

    return this.prisma.refunds.findMany({
      where,
      skip: filters?.skip ?? 0,
      take: Math.min(filters?.take ?? 100, 100),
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
    });
  }

  /**
   * Get a single refund by ID, scoped to tenant.
   */
  async findOne(id: string, tenantId: string) {
    const refund = await this.prisma.refunds.findFirst({
      where: { id, tenant_id: tenantId, deleted_at: null },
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
        users_refunds_approved_byTousers: { select: { id: true, email: true } },
      },
    });

    if (!refund) throw new NotFoundException('Refund not found');
    return refund;
  }
}
