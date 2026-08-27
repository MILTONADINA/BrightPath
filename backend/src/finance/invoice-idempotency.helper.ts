import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

/**
 * R72-13: idempotency lookup for POST /finance/invoices (CreateInvoiceWithItemsDto).
 *
 * InvoicesService.create() persists the client-supplied invoice_number verbatim,
 * but the portal's CreateInvoiceDialog mints a FRESH `INV-${Date.now()}` on every
 * submit, so the @@unique([tenant_id, invoice_number]) constraint NEVER collides
 * on a double-click / offline-replay and the student is billed twice.
 *
 * Two-tier dedupe, tenant-scoped on BOTH tiers (the Prisma `postgres` role bypasses
 * RLS, so an unscoped lookup could match another tenant's row):
 *   1. If the client minted an idempotency key (client_request_id), look the row up
 *      by its PK — create() stamps `id` with that key, so a replay collides on the PK.
 *   2. Otherwise fall back to the natural key — an existing OUTSTANDING invoice for
 *      the same student + total + due date — so a keyless double-submit still dedupes.
 *      The caller holds the same transaction-scoped canonical-obligation lock
 *      used by /financial, so truly-concurrent keyless submits cannot both miss.
 *
 * Mirrors financial/invoice-create.helper.ts:findExistingInvoice (R71-03).
 */
// Natural-key idempotency window: a double-submit/retry lands within minutes;
// a real re-bill of the same amount later must NOT be swallowed as a replay.
const INVOICE_DEDUP_WINDOW_MS = 10 * 60 * 1000; // 10 minutes

export async function findExistingFinanceInvoice(
  prisma: PrismaService,
  tenantId: string,
  args: {
    clientRequestId?: string;
    studentId: string;
    totalAmount: string;
    dueDate: Date;
  },
): Promise<{ id: string } | null> {
  if (args.clientRequestId) {
    return prisma.invoices.findFirst({
      where: { id: args.clientRequestId, tenant_id: tenantId },
      include: { invoiceItems: { where: { tenant_id: tenantId } } },
    });
  }

  try {
    // `Prisma.Decimal` accepts NaN/Infinity (decimal.js semantics) and EVERY
    // comparison against NaN answers false, so `lessThanOrEqualTo(0)` alone
    // lets a garbage total fall through to the natural-key lookup — where
    // Prisma would match on an unusable filter. Require a finite, positive
    // total explicitly: only a real amount can identify a replay.
    const total = new Prisma.Decimal(args.totalAmount);
    if (!total.isFinite() || !total.greaterThan(0)) return null;
  } catch {
    return null;
  }

  return prisma.invoices.findFirst({
    where: {
      tenant_id: tenantId,
      student_id: args.studentId,
      total_amount: args.totalAmount,
      due_date: args.dueDate,
      // Only an OUTSTANDING (not paid/cancelled/draft) invoice is a replay
      // candidate — a settled one must not absorb a fresh, legitimate re-bill.
      status: 'pending',
      deleted_at: null,
      // Recency window: the natural-key fallback (no clientRequestId) must only
      // treat a JUST-created identical invoice as a double-submit replay. Without
      // it, a legitimately-distinct re-bill of the same amount weeks later is
      // silently dropped (under-billing).
      created_at: { gte: new Date(Date.now() - INVOICE_DEDUP_WINDOW_MS) },
    },
    include: { invoiceItems: { where: { tenant_id: tenantId } } },
    orderBy: { created_at: 'desc' },
  });
}

/**
 * client-FK-on-write guard for POST /finance/invoices: academic_year_id
 * (REQUIRED NOT-NULL FK), term_id (optional FK), and line fee_profile_id are
 * client-supplied. The Prisma `postgres` role bypasses RLS, so a tenant-A caller
 * could otherwise reference tenant-B academic/fee records. Validate them before
 * create. Extracted from InvoicesService.create to keep the service under the
 * 200-line cap (R72-13).
 */
export async function assertInvoiceFksInTenant(
  prisma: PrismaService,
  tenantId: string,
  academicYearId: string,
  termId?: string,
  items?: Array<{ fee_profile_id?: string }>,
  studentOrganizationId?: string | null,
): Promise<void> {
  const academicYear = await prisma.academic_years.findFirst({
    where: { id: academicYearId, tenant_id: tenantId },
    select: { id: true },
  });
  if (!academicYear) {
    throw new NotFoundException('Academic year not found');
  }
  if (termId) {
    const term = await prisma.terms.findFirst({
      where: {
        id: termId,
        tenant_id: tenantId,
        academic_year_id: academicYearId,
      },
      select: { id: true },
    });
    if (!term) {
      throw new NotFoundException('Term not found');
    }
  }
  const feeIds = [
    ...new Set(
      (items ?? []).flatMap((item) =>
        item.fee_profile_id ? [item.fee_profile_id] : [],
      ),
    ),
  ];
  if (feeIds.length > 0) {
    // The FK accepts another tenant's or retired structure under service_role;
    // that would make the invoice attribute a live charge to the wrong fee.
    const fees = await prisma.fee_structures.findMany({
      where: {
        id: { in: feeIds },
        tenant_id: tenantId,
        is_active: true,
        deleted_at: null,
      },
      select: {
        id: true,
        academic_year_id: true,
        organization_id: true,
      },
      take: feeIds.length,
    });
    if (
      fees.length !== feeIds.length ||
      fees.some(
        (fee) =>
          fee.academic_year_id !== academicYearId ||
          (fee.organization_id !== null &&
            fee.organization_id !== studentOrganizationId),
      )
    ) {
      throw new NotFoundException('Fee structure not found');
    }
  }
}
