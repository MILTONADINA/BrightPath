import { randomUUID } from 'crypto';
import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTenantInvoiceDto } from './dto/finance-writes.dto';
import {
  resolveTenantCalendarDateInput,
  resolveTenantLocalDate,
} from '../common/tenant-timezone.util';

/**
 * Create one platform subscription invoice with a collision-resistant number.
 * A timestamp alone collides when two admins generate invoices in the same
 * millisecond, making the second legitimate charge fail its unique constraint.
 */
export async function createTenantSubscriptionInvoice(
  prisma: PrismaService,
  tenantId: string,
  dto: CreateTenantInvoiceDto,
  stamp: number,
) {
  const suffix = randomUUID().replace(/-/g, '').slice(0, 12).toUpperCase();
  // subscription_invoices.billing_period_end and due_date are @db.Date
  // calendar days. Normalize both date-only input and supported legacy
  // date-time input in the tenant's IANA timezone before the transaction so
  // PostgreSQL never truncates a UTC instant into the wrong local day.
  const dueDate = await resolveTenantCalendarDateInput(
    prisma,
    tenantId,
    dto.due_date,
  );
  const dueDateKey = dueDate.toISOString().slice(0, 10);
  const billingStart = new Date(
    await resolveTenantLocalDate(prisma, tenantId, new Date(stamp)),
  );
  return prisma.$transaction(async (tx) => {
    const lockKey = `subscription-invoice-create:${tenantId}:${dto.clientRequestId}`;
    await tx.$executeRaw(
      Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`,
    );
    const marker = JSON.stringify([{ client_request_id: dto.clientRequestId }]);
    const prior = await tx.$queryRaw<
      Array<{
        id: string;
        amount: unknown;
        due_date: Date;
        line_items: unknown;
      }>
    >(Prisma.sql`
      SELECT id, amount, due_date, line_items
      FROM public.subscription_invoices
      WHERE tenant_id = ${tenantId}::uuid
        AND line_items @> ${marker}::jsonb
      ORDER BY created_at ASC
      LIMIT 1
    `);
    if (prior[0]) {
      const item = Array.isArray(prior[0].line_items)
        ? (prior[0].line_items[0] as {
            amount?: unknown;
            description?: unknown;
          })
        : {};
      const sameIntent =
        new Prisma.Decimal(prior[0].amount as Prisma.Decimal.Value).equals(
          dto.amount,
        ) &&
        item.description === dto.description &&
        prior[0].due_date.toISOString().slice(0, 10) === dueDateKey;
      if (!sameIntent) {
        throw new ConflictException(
          'Client request id was already used for a different invoice intent',
        );
      }
      return { invoiceId: prior[0].id };
    }
    const invoice = await tx.subscription_invoices.create({
      data: {
        tenant_id: tenantId,
        invoice_number: `SUB-${stamp.toString(36).toUpperCase()}-${suffix}`,
        amount: dto.amount,
        total_amount: dto.amount,
        billing_period_start: billingStart,
        billing_period_end: dueDate,
        due_date: dueDate,
        status: 'pending',
        line_items: [
          {
            description: dto.description,
            amount: dto.amount,
            client_request_id: dto.clientRequestId,
          },
        ],
      },
      select: { id: true },
    });
    return { invoiceId: invoice.id };
  });
}
