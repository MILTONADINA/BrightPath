import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTenantInvoiceDto } from './dto/finance-writes.dto';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';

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
  const billingStart = new Date(
    await resolveTenantLocalDate(prisma, tenantId, new Date(stamp)),
  );
  const invoice = await prisma.subscription_invoices.create({
    data: {
      tenant_id: tenantId,
      invoice_number: `SUB-${stamp.toString(36).toUpperCase()}-${suffix}`,
      amount: dto.amount,
      total_amount: dto.amount,
      billing_period_start: billingStart,
      billing_period_end: new Date(dto.due_date),
      due_date: new Date(dto.due_date),
      status: 'pending',
      line_items: [{ description: dto.description, amount: dto.amount }],
    },
    select: { id: true },
  });
  return { invoiceId: invoice.id };
}
