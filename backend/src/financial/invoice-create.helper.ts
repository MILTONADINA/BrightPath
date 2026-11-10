import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  createInvoiceWithNumberRetry,
  generateInvoiceNumber,
} from './invoice-number.helper';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { deriveInvoiceBalance } from './invoice-balance.helper';
import { assertInvoiceBalanceInvariant } from '../finance/invoice-balance-invariant.helper';
import { resolveTenantCurrency } from './financial-currency.helper';
import { lockInvoiceCreate } from '../finance/invoice-create-lock.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { assertScopeCoversOrganization } from '../common/organization-scope.helper';
import { lockAndAssertInvoiceRelations } from '../finance/finance-exact-relation-guard.helper';
import { assertFinanceCohortRelationIntegrity } from '../finance/finance-relation-integrity-preflight.helper';
import {
  fixedMoneyFromMinorUnits,
  minorUnitsFromMoney,
} from '../finance/exact-decimal.helper';

const positiveMoney = (value: unknown): string | null => {
  const minor = minorUnitsFromMoney(value);
  return minor !== null && minor > 0n ? fixedMoneyFromMinorUnits(minor) : null;
};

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
  scope?: ActorOrganizationScope,
): Promise<Prisma.invoicesUncheckedCreateInput> {
  const student = await prisma.students.findFirst({
    where: {
      id: data.student_id as string,
      tenant_id: tenantId,
      deleted_at: null,
    },
    select: { id: true, organization_id: true },
  });
  if (!student) throw new NotFoundException('Student not found');
  if (scope) {
    assertScopeCoversOrganization(
      scope,
      student.organization_id,
      "the student's school",
    );
  }

  const currentYear = await prisma.academic_years.findFirst({
    where: { tenant_id: tenantId, is_current: true },
    select: { id: true },
  });
  if (!currentYear) {
    throw new NotFoundException(
      'No current academic year is set for this tenant',
    );
  }

  const feeStructureId = data.fee_structure_id as string | undefined;
  if (feeStructureId) {
    // The FK only proves the row exists; Prisma's service-role connection
    // bypasses RLS. Without this tenant predicate an admin can attach another
    // school's fee structure to this invoice item, corrupting both ledgers.
    const feeStructure = await prisma.fee_structures.findFirst({
      where: {
        id: feeStructureId,
        tenant_id: tenantId,
        is_active: true,
        deleted_at: null,
        OR: [
          { organization_id: student.organization_id },
          { organization_id: null },
        ],
      },
      select: { id: true },
    });
    if (!feeStructure) throw new NotFoundException('Fee structure not found');
  }

  const totalAmount = positiveMoney(data.amount);
  if (!totalAmount) {
    throw new BadRequestException('amount must be a positive number');
  }
  const description = (data.description as string) || 'Invoice';
  const currency = await resolveTenantCurrency(prisma, tenantId);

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
    organization_id: student.organization_id,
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
    // One line carries the entire charge, so subtotal must equal that line.
    // Leaving the schema default (0) makes invoice exports report a zero
    // subtotal next to a non-zero total.
    subtotal: totalAmount,
    total_amount: totalAmount,
    currency,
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
          fee_structure_id: feeStructureId,
        },
      ],
    },
  };
}

/** Build, serialize on the natural obligation key, re-check, then insert. */
export async function createFinancialInvoiceSerialized(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  data: Record<string, unknown>,
  scope?: ActorOrganizationScope,
) {
  const createData = await buildInvoiceCreateData(
    prisma,
    tenantId,
    userId,
    data,
    scope,
  );
  return prisma.$transaction(async (tx) => {
    const amount = positiveMoney(data.amount);
    if (!amount) {
      throw new BadRequestException('amount must be a positive number');
    }
    const recentCutoff = new Date(Date.now() - INVOICE_CREATE_DEDUP_WINDOW_MS);
    await lockInvoiceCreate(tx, {
      tenantId,
      clientRequestId: data.client_request_id as string | undefined,
      studentId: data.student_id as string,
      academicYearId: createData.academic_year_id,
      dueDate: createData.due_date as Date,
      totalAmount: amount,
      lines: [
        {
          description: (data.description as string) || 'Invoice',
          feeStructureId: (data.fee_structure_id as string | undefined) ?? null,
          amount,
          quantity: 1,
          unitPrice: amount,
        },
      ],
    });
    const clientRequestId = data.client_request_id as string | undefined;
    const requestedDueDate = data.due_date
      ? new Date(data.due_date as string)
      : undefined;
    const description = (data.description as string) || 'Invoice';
    const feeStructureId = data.fee_structure_id as string | undefined;
    // Select the replay cohort from tenant-owned base rows and the requested
    // line scalars, never through a valid-relation join. Otherwise a poisoned
    // prior obligation is erased as "no replay" and the retry bills twice.
    await assertFinanceCohortRelationIntegrity(tx, {
      tenantId,
      context: 'Legacy invoice-create replay',
      actorScope: scope,
      invoiceFilter: clientRequestId
        ? Prisma.sql`AND integrity_base_invoice.id = ${clientRequestId}::uuid`
        : Prisma.sql`
            AND integrity_base_invoice.student_id =
              ${data.student_id}::uuid
            AND integrity_base_invoice.total_amount = ${amount}
            AND integrity_base_invoice.status = 'pending'
            AND integrity_base_invoice.created_at >= ${recentCutoff}
            ${
              requestedDueDate
                ? Prisma.sql`AND integrity_base_invoice.due_date = ${requestedDueDate}`
                : Prisma.empty
            }
            AND EXISTS (
              SELECT 1 FROM invoice_items integrity_requested_item
              WHERE integrity_requested_item.invoice_id =
                integrity_base_invoice.id
                AND integrity_requested_item.description = ${description}
                AND integrity_requested_item.fee_structure_id IS NOT DISTINCT
                  FROM ${feeStructureId ?? null}::uuid
                AND integrity_requested_item.amount = ${amount}
            )
          `,
    });
    const existing = await findExistingInvoice(
      tx as unknown as PrismaService,
      tenantId,
      data,
      recentCutoff,
    );
    if (existing) {
      await lockAndAssertInvoiceRelations(tx, {
        tenantId,
        invoiceId: existing.id,
        context: 'Legacy invoice-create replay result',
        actorScope: scope,
      });
      return tx.invoices.findFirst({
        where: { id: existing.id, tenant_id: tenantId, deleted_at: null },
        include: { invoiceItems: true },
      });
    }
    const created = await createInvoiceWithNumberRetry(
      tx.invoices,
      createData,
      {
        include: { invoiceItems: { where: { tenant_id: tenantId } } },
      },
    );
    await assertInvoiceBalanceInvariant(tx, tenantId, created.id);
    await lockAndAssertInvoiceRelations(tx, {
      tenantId,
      invoiceId: created.id,
      context: 'Legacy created invoice',
      actorScope: scope,
    });
    return created;
  });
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
 *     for the same student + amount + due date + line identity — so a keyless
 *     double-submit still dedupes without suppressing a distinct equal-value
 *     fee. RESIDUAL RACE: two truly-concurrent keyless submits can both pass
 *     this read before either insert commits; the keyed path closes that
 *     window. The caller now holds a transaction-scoped advisory lock on this
 *     complete natural identity, so concurrent keyless reads cannot both miss.
 */
const INVOICE_CREATE_DEDUP_WINDOW_MS = 10 * 60 * 1000; // 10-min idempotency window

export async function findExistingInvoice(
  prisma: PrismaService,
  tenantId: string,
  data: Record<string, unknown>,
  recentCutoff = new Date(Date.now() - INVOICE_CREATE_DEDUP_WINDOW_MS),
): Promise<{ id: string } | null> {
  const clientRequestId = data.client_request_id as string | undefined;
  if (clientRequestId) {
    return prisma.invoices.findFirst({
      where: { id: clientRequestId, tenant_id: tenantId },
      include: { invoiceItems: { where: { tenant_id: tenantId } } },
    });
  }

  const totalAmount = positiveMoney(data.amount);
  if (!totalAmount) return null;
  const dueDate = data.due_date ? new Date(data.due_date as string) : undefined;
  const description = (data.description as string) || 'Invoice';
  const feeStructureId = data.fee_structure_id as string | undefined;

  return prisma.invoices.findFirst({
    where: {
      tenant_id: tenantId,
      student_id: data.student_id as string,
      total_amount: totalAmount,
      status: 'pending',
      deleted_at: null,
      // Two distinct fees can legitimately have the same amount and due date
      // (for example, lunch and transport). Include the line identity or the
      // second charge is mistaken for a retry and silently never invoiced.
      invoiceItems: {
        some: {
          tenant_id: tenantId,
          description,
          fee_structure_id: feeStructureId ?? null,
          amount: totalAmount,
        },
      },
      ...(dueDate ? { due_date: dueDate } : {}),
      // Recency window: only a JUST-created identical invoice is a double-submit
      // replay; a legitimate re-bill of the same amount later must create (else
      // under-billing). Mirrors invoice-idempotency.helper.
      created_at: {
        gte: recentCutoff,
      },
    },
    include: { invoiceItems: { where: { tenant_id: tenantId } } },
    orderBy: { created_at: 'desc' },
  });
}
