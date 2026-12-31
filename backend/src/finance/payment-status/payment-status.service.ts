import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  PaymentInitiationPageDto,
  PaymentInitiationQueryDto,
  PaymentStatusView,
} from './payment-status.dto';

const MOBILE_METHODS = ['mpesa', 'airtel', 'mtn'];
const SELECT = {
  id: true,
  payment_reference: true,
  payment_method: true,
  status: true,
  receipt_number: true,
  created_at: true,
  updated_at: true,
} as const;

type Row = Prisma.paymentsGetPayload<{ select: typeof SELECT }>;

/** Read only: no provider is called and no row is written. */
@Injectable()
export class PaymentStatusService {
  constructor(private readonly prisma: PrismaService) {}

  /** A payment's school is its own, or its invoice's when it records none. */
  private scope(
    tenantId: string,
    organizationIds: string[],
  ): Prisma.paymentsWhereInput {
    const school = { in: organizationIds };
    return {
      tenant_id: tenantId,
      deleted_at: null,
      payment_method: { in: MOBILE_METHODS },
      OR: [
        { organization_id: school },
        { organization_id: null, invoices: { organization_id: school } },
      ],
    };
  }

  private view(row: Row): PaymentStatusView {
    return {
      reference: row.payment_reference ?? '',
      payment_id: row.id,
      method: row.payment_method,
      status: row.status,
      receipt_number: row.receipt_number,
      initiated_at: row.created_at.toISOString(),
      updated_at: row.updated_at.toISOString(),
    };
  }

  async byReference(
    tenantId: string,
    organizationIds: string[],
    reference: string,
  ): Promise<PaymentStatusView> {
    const row = await this.prisma.payments.findFirst({
      where: {
        ...this.scope(tenantId, organizationIds),
        payment_reference: reference,
      },
      select: SELECT,
    });
    if (!row) throw new NotFoundException('Payment not found');
    return this.view(row);
  }

  async initiations(
    tenantId: string,
    organizationIds: string[],
    query: PaymentInitiationQueryDto,
  ): Promise<PaymentInitiationPageDto> {
    const where: Prisma.paymentsWhereInput = {
      ...this.scope(tenantId, organizationIds),
      payment_reference: { not: null },
    };
    if (query.cursor) {
      const known = await this.prisma.payments.findFirst({
        where: { ...where, id: query.cursor },
        select: { id: true },
      });
      if (!known) throw new BadRequestException('Unknown cursor');
    }
    const limit = query.limit ?? 25;
    const rows = await this.prisma.payments.findMany({
      where,
      select: SELECT,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
    });
    const items = rows.slice(0, limit);
    return {
      pagination: 'LIVE_KEYSET',
      items: items.map((row) => this.view(row)),
      next_cursor: rows.length > limit ? items[items.length - 1].id : null,
    };
  }
}
