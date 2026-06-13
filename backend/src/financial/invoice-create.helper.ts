import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { assertStudentInTenant } from '../counseling/counseling.helpers';

/**
 * R21-02: builds the tenant-scoped Prisma `create` payload for
 * POST /financial/invoices.
 *
 * CreateInvoiceDto delivers a single scalar `amount`; the global ValidationPipe
 * is whitelist + forbidNonWhitelisted, so an `items[]` array or a client
 * `academic_year_id`/`term_id` can never arrive. The previous service read
 * `data.items` (always `[]` → total_amount/balance = 0) and wrote the NOT-NULL
 * `academic_year_id` FK from a stripped field (always `undefined` → Prisma 500).
 *
 * This mirrors finance/invoices.service.ts (R9-07):
 *  - validate the student belongs to the caller's tenant BEFORE the create
 *    (the FK alone is satisfied by ANY tenant's student because the DB role
 *    bypasses RLS, and the joined reads would then leak that student's PII);
 *  - derive `academic_year_id` server-side from the tenant's current academic
 *    year — never trust a client FK;
 *  - anchor `total_amount`/`balance` on the validated scalar `amount`, and emit
 *    one line item carrying the full amount so the PDF/export and the ledger agree.
 */
export async function buildInvoiceCreateData(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  data: Record<string, unknown>,
): Promise<Prisma.invoicesUncheckedCreateInput> {
  await assertStudentInTenant(prisma, tenantId, data.student_id as string);

  const currentYear = await prisma.academic_years.findFirst({
    where: { tenant_id: tenantId, is_current: true },
    select: { id: true },
  });
  if (!currentYear) {
    throw new NotFoundException(
      'No current academic year is set for this tenant',
    );
  }

  const amount = Number(data.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new BadRequestException('amount must be a positive number');
  }
  const totalAmount = Math.round(amount * 100) / 100;
  const description = (data.description as string) || 'Invoice';

  return {
    tenant_id: tenantId,
    student_id: data.student_id as string,
    academic_year_id: currentYear.id,
    issue_date: new Date(),
    due_date: data.due_date ? new Date(data.due_date as string) : new Date(),
    invoice_number: `INV-${randomUUID().split('-')[0].toUpperCase()}`,
    // 'pending' = issued, awaiting payment (canonical). 'issued' would drop the
    // invoice out of every outstanding/reconciliation query.
    status: 'pending',
    created_by: userId,
    total_amount: totalAmount,
    balance: totalAmount,
    invoiceItems: {
      create: [
        {
          tenant_id: tenantId,
          description,
          quantity: 1,
          unit_price: totalAmount,
          amount: totalAmount,
          fee_structure_id: data.fee_structure_id as string | undefined,
        },
      ],
    },
  };
}
