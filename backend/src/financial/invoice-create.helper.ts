import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { assertStudentInTenant } from '../counseling/counseling.helpers';
import { generateInvoiceNumber } from './invoice-number.helper';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { deriveInvoiceBalance } from './invoice-balance.helper';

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

  // R71-03: when the client supplied an idempotency key, stamp it as the row's
  // PK so a replay collides on the primary key instead of minting a second
  // invoice (the existence check in the service already short-circuits a replay
  // that reaches the DB before this insert commits; the PK is the durable
  // backstop). UUID format is validated on the DTO.
  const clientRequestId = data.client_request_id as string | undefined;

  // issue_date/due_date are @db.Date: write the tenant-local calendar date at
  // UTC-midnight, else `new Date()` truncates to the UTC day and an
  // east-of-UTC tenant near local midnight stores the date one day early.
  const localToday = new Date(await resolveTenantLocalDate(prisma, tenantId));

  return {
    ...(clientRequestId ? { id: clientRequestId } : {}),
    tenant_id: tenantId,
    student_id: data.student_id as string,
    academic_year_id: currentYear.id,
    issue_date: localToday,
    due_date: data.due_date ? new Date(data.due_date as string) : localToday,
    // High-entropy default; createInvoiceWithNumberRetry regenerates this on a
    // P2002 collision, so the ~32-bit birthday-collision 500 is gone.
    invoice_number: generateInvoiceNumber(),
    // 'pending' = issued, awaiting payment (canonical). 'issued' would drop the
    // invoice out of every outstanding/reconciliation query.
    status: 'pending',
    created_by: userId,
    total_amount: totalAmount,
    // Use the same Decimal derivation as /finance invoice creation. The live
    // column has no generated default, so omission leaves a reminder-invisible NULL.
    balance: deriveInvoiceBalance(totalAmount),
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

/**
 * R71-03: idempotency lookup for POST /financial/invoices — the create() path
 * mints a fresh `invoice_number: INV-${randomUUID()}` on every call, so the
 * @@unique([tenant_id, invoice_number]) constraint NEVER collides on a retry /
 * double-click / offline-replay and the student gets billed twice.
 *
 * Two-tier dedupe (tenant-scoped on BOTH tiers — the Prisma DB role bypasses
 * RLS, so an unscoped lookup could match another tenant's row):
 *  1. If the client minted an idempotency key (CreateInvoiceDto.client_request_id),
 *     look the row up by its PK (we stamp `id` with that key on create).
 *  2. Otherwise fall back to the natural key — an existing OUTSTANDING invoice
 *     for the same student + amount + due date — so a keyless double-submit
 *     still dedupes. RESIDUAL RACE: two truly-concurrent keyless submits can
 *     both pass this read before either insert commits; the keyed path closes
 *     that window, and the proposed @@unique([tenant_id, student_id, due_date,
 *     total_amount]) partial index would make even the keyless path durable.
 *     We deliberately do NOT add that index here (read-only on schema).
 */
const INVOICE_CREATE_DEDUP_WINDOW_MS = 10 * 60 * 1000; // 10-min idempotency window

export async function findExistingInvoice(
  prisma: PrismaService,
  tenantId: string,
  data: Record<string, unknown>,
): Promise<{ id: string } | null> {
  const clientRequestId = data.client_request_id as string | undefined;
  if (clientRequestId) {
    return prisma.invoices.findFirst({
      where: { id: clientRequestId, tenant_id: tenantId },
      include: { invoiceItems: true },
    });
  }

  const amount = Number(data.amount);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const totalAmount = Math.round(amount * 100) / 100;
  const dueDate = data.due_date ? new Date(data.due_date as string) : undefined;

  return prisma.invoices.findFirst({
    where: {
      tenant_id: tenantId,
      student_id: data.student_id as string,
      total_amount: totalAmount,
      status: 'pending',
      deleted_at: null,
      ...(dueDate ? { due_date: dueDate } : {}),
      // Recency window: only a JUST-created identical invoice is a double-submit
      // replay; a legitimate re-bill of the same amount later must create (else
      // under-billing). Mirrors invoice-idempotency.helper.
      created_at: {
        gte: new Date(Date.now() - INVOICE_CREATE_DEDUP_WINDOW_MS),
      },
    },
    include: { invoiceItems: true },
    orderBy: { created_at: 'desc' },
  });
}
