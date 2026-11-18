import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import {
  CreatedAtCursor,
  createdAtCursorArgs,
} from '../common/keyset-pagination.helper';
import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { paymentOrganizationWhere } from '../finance/finance-organization-scope.helper';
import { Prisma } from '@prisma/client';
import {
  narrowGuardianDerivedPaymentStudentIds,
  parentPayerObligationView,
} from '../parents/parents-live-learners.helper';
import type {
  PayerItemRefusal,
  PayerObligationView,
} from '../identity/learner-relationship-payer-items.helper';
import {
  assertFinanceCohortRelationIntegrity,
  readFinanceCohortSnapshot,
} from '../finance/finance-relation-integrity-preflight.helper';

type FinancialScopeClient = PrismaService | Prisma.TransactionClient;

// Roles that see ALL students' financial records (no per-family scoping). Any
// caller WITHOUT one of these (i.e. parent/student only) is scoped to their own
// children. Shared by the financial invoice + payment-receipt controllers.
//
// IDOR clamp: 'teacher'/'hod' are deliberately NOT financial staff. No financial
// read endpoint grants them, but a staff member whose OWN child is enrolled holds
// BOTH 'teacher'/'hod' AND 'parent'/'student'. If those roles were here, that
// caller would pass the parent gate yet be treated as staff and read EVERY
// family's invoices/receipts. Excluding them forces the parent/student path so
// childStudentIds clamps them to their own children.
const FINANCIAL_STAFF_ROLES = [
  'admin',
  'bursar',
  'finance',
  'principal',
  'school_admin',
  'owner',
];

/**
 * Resolve the parent-scope user id for a financial read: undefined for staff
 * (full tenant access), the caller's own sub for a parent/student (restricts
 * the read to their OWN children). Centralised so the invoice and receipt
 * controllers apply identical isolation.
 */
export function resolveParentScope(
  req: AuthenticatedRequest,
): string | undefined {
  const roles = req.userRoles ?? [];
  const isStaff = roles.some((r) => FINANCIAL_STAFF_ROLES.includes(r));
  return !isStaff ? req.user.sub : undefined;
}

/**
 * student_ids the given end-user (parent OR student) may read, tenant-scoped.
 * Shared by the financial invoice + payment-receipt reads so a parent/student
 * caller is restricted to their OWN family (anti cross-family IDOR). Extracted
 * from FinancialFeesService.childStudentIds so the payments service can reuse
 * the exact same scoping query without duplicating it.
 *
 * R63: a STUDENT is not a guardian of themselves — their identity maps to a
 * `students` row via `students.profile_id == userId`, NOT through
 * `student_guardians`. The guardian-link query alone therefore returned [] for a
 * student caller, so `GET /financial/invoices` (and the single-invoice fetch)
 * silently showed a logged-in student ZERO of their own fees — the dead
 * student-payments flow. We now union the caller's OWN student row(s) with any
 * guardian-linked children, mirroring resolveAccessibleStudentIds (the M-Pesa
 * gateway scope) so both read paths agree. A parent has no own-student row, so
 * the self arm is a no-op for them (parent scoping is unchanged).
 */
export async function childStudentIds(
  prisma: FinancialScopeClient,
  tenantId: string,
  userId: string,
): Promise<string[]> {
  const [selfRows, links] = await Promise.all([
    prisma.students.findMany({
      where: { profile_id: userId, tenant_id: tenantId }, // prisma-scan-allow-unbounded: own student rows are inherently bounded (~1)
      select: { id: true },
    }),
    allGuardianStudentLinks(prisma, tenantId, userId),
  ]);
  // FR-012: behind identity.relationships, guardian-derived ids keep only
  // learners with a live payer relationship; own student rows are unchanged.
  const guardianIds = await narrowGuardianDerivedPaymentStudentIds(
    prisma,
    tenantId,
    userId,
    links.map((l) => l.student_id),
  );
  const ids = new Set<string>();
  for (const s of selfRows) ids.add(s.id);
  for (const id of guardianIds) ids.add(id);
  return [...ids];
}

async function allGuardianStudentLinks(
  prisma: FinancialScopeClient,
  tenantId: string,
  userId: string,
): Promise<Array<{ student_id: string }>> {
  const links: Array<{ student_id: string }> = [];
  let cursor: CreatedAtCursor | null = null;
  for (;;) {
    const page: Array<{ id: string; student_id: string }> =
      await prisma.student_guardians.findMany({
        // INV-TRUTH-004: authorization needs every link; this relation has no
        // schema bound, so follow stable keyset pages instead of capping it.
        where: {
          tenant_id: tenantId,
          guardians: { user_id: userId, tenant_id: tenantId },
        },
        select: { id: true, student_id: true },
        orderBy: { id: 'asc' },
        take: 100,
        ...createdAtCursorArgs(cursor),
      });
    assertMaterializationWithinLimit(
      links.length,
      page.length,
      'guardian financial scope',
    );
    links.push(...page);
    if (page.length < 100) return links;
    cursor = { id: page[page.length - 1].id };
  }
}

/**
 * Tenant-scoped payment-receipt fetch with optional parent/student family
 * scoping. R55-01: GET /financial/payments/:id/receipt is parent-reachable
 * (admin/bursar/principal/parent) but had no per-family scoping, so a guessed
 * payment id leaked another family's student name/email/phone (students.profiles
 * join) + the linked invoice — the round-49 /financial/invoices/:id cross-family
 * parent IDOR on the un-swept payments-receipt sibling. When parentScopeUserId
 * is set (the caller is parent/student, not staff) the receipt is returned only
 * when its student is one of the caller's OWN children; otherwise null is
 * returned — the SAME value as not-found, so this is not an existence oracle
 * (mirrors FinancialFeesService.findOneInvoice).
 */
/** Shared M-Pesa status read shape (reconciled + unchanged paths agree). */
export function shapeMpesaStatus(
  p: {
    id: string;
    payment_reference: string | null;
    amount: unknown;
    currency: string | null;
    receipt_number: string | null;
  },
  status: string | null,
  updatedAt: Date | null,
  extra?: { daraja_result: string },
) {
  return {
    id: p.id,
    status,
    checkoutRequestId: p.payment_reference,
    amount: p.amount,
    currency: p.currency,
    receipt_number: p.receipt_number,
    updated_at: updatedAt,
    ...extra,
  };
}

/**
 * R55-02: true iff the payment's student is one of the parent/student caller's
 * OWN children. Used by the M-Pesa status read (matched by the guessable
 * receipt_number arm) to block a parent reading — or triggering a Daraja
 * reconciliation on — another family's payment. Mirrors getReceiptScoped's
 * not-found clamp; returns false (caller maps to NOT_FOUND, no oracle) when the
 * payment has no student or it is not the caller's child.
 */
export async function paymentBelongsToParentChildren(
  prisma: PrismaService,
  tenantId: string,
  parentScopeUserId: string,
  studentId: string | null | undefined,
): Promise<boolean> {
  if (!studentId) return false;
  const childIds = await childStudentIds(prisma, tenantId, parentScopeUserId);
  return childIds.includes(studentId);
}

const MPESA_STATUS_PAYMENT_SELECT = {
  id: true,
  status: true,
  payment_reference: true,
  amount: true,
  currency: true,
  receipt_number: true,
  updated_at: true,
  metadata: true,
  invoice_id: true,
  student_id: true,
} as const;

/** Read a legacy M-Pesa status target only after proving its exact base cohort. */
export function readLegacyMpesaStatusPayment(
  prisma: PrismaService,
  tenantId: string,
  checkoutRequestId: string,
  actorScope?: ActorOrganizationScope,
) {
  return readFinanceCohortSnapshot(
    prisma,
    {
      tenantId,
      context: 'Legacy M-Pesa status',
      actorScope,
      paymentFilter: Prisma.sql`
        AND (
          integrity_base_payment.payment_reference = ${checkoutRequestId}
          OR integrity_base_payment.receipt_number = ${checkoutRequestId}
        )
      `,
    },
    (tx) =>
      tx.payments.findFirst({
        where: {
          tenant_id: tenantId,
          deleted_at: null,
          OR: [
            { payment_reference: checkoutRequestId },
            { receipt_number: checkoutRequestId },
          ],
          ...paymentOrganizationWhere(actorScope, tenantId),
        },
        select: MPESA_STATUS_PAYMENT_SELECT,
      }),
  );
}

/** Re-read a settlement race winner under the same exact relation proof. */
export function readLegacyMpesaStatusPaymentById(
  prisma: PrismaService,
  tenantId: string,
  paymentId: string,
  expectedStudentId: string,
  actorScope?: ActorOrganizationScope,
) {
  return readFinanceCohortSnapshot(
    prisma,
    {
      tenantId,
      context: 'Legacy M-Pesa settlement state',
      actorScope,
      paymentFilter: Prisma.sql`
        AND integrity_base_payment.id = ${paymentId}::uuid
        AND integrity_base_payment.student_id = ${expectedStudentId}::uuid
      `,
    },
    (tx) =>
      tx.payments.findFirst({
        where: {
          id: paymentId,
          tenant_id: tenantId,
          student_id: expectedStudentId,
          deleted_at: null,
          ...paymentOrganizationWhere(actorScope, tenantId),
        },
        select: MPESA_STATUS_PAYMENT_SELECT,
      }),
  );
}

export async function getReceiptScoped(
  prisma: PrismaService,
  tenantId: string,
  id: string,
  parentScopeUserId?: string,
  scope?: ActorOrganizationScope,
) {
  return prisma.$transaction(
    async (tx) => {
      const childIds = parentScopeUserId
        ? await childStudentIds(tx, tenantId, parentScopeUserId)
        : null;
      if (childIds?.length === 0) return null;
      const childFilter = childIds
        ? Prisma.sql`AND integrity_base_payment.student_id IN (${Prisma.join(
            childIds.map((childId) => Prisma.sql`${childId}::uuid`),
          )})`
        : Prisma.empty;
      await assertFinanceCohortRelationIntegrity(tx, {
        tenantId,
        context: 'Legacy payment receipt',
        paymentFilter: Prisma.sql`
          AND integrity_base_payment.id = ${id}::uuid
          ${childFilter}
        `,
      });
      const payment = await tx.payments.findFirst({
        where: {
          id,
          tenant_id: tenantId,
          deleted_at: null,
          ...(childIds ? { student_id: { in: childIds } } : {}),
          ...paymentOrganizationWhere(scope, tenantId),
        },
        include: {
          // PII clamp: receipt rendering needs only the student's name.
          students: {
            select: {
              id: true,
              first_name: true,
              last_name: true,
              profiles: { select: { full_name: true } },
            },
          },
          invoices: true,
        },
      });
      if (childIds && payment && !childIds.includes(payment.student_id)) {
        return null;
      }
      return payment;
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      timeout: 10_000,
    },
  );
}

/**
 * FR-021 / US-21.9: the per-item payer view for a parent/student financial
 * read. Staff reads (no parentScopeUserId) and flag-OFF reads return null, so
 * the legacy response is unchanged. A school-scoped actor passes only its
 * accepted schools; a tenant-wide or self-access actor resolves the tenant's
 * own schools on the server.
 */
export async function payerInvoiceView(
  prisma: FinancialScopeClient,
  tenantId: string,
  parentScopeUserId: string | undefined,
  scope?: ActorOrganizationScope,
  invoiceIds?: readonly string[],
  env: Readonly<Record<string, string | undefined>> = process.env,
): Promise<PayerObligationView | null> {
  if (!parentScopeUserId) return null;
  const orgs = scope && !scope.tenantWide ? scope.organizationIds : undefined;
  return parentPayerObligationView(
    prisma,
    tenantId,
    parentScopeUserId,
    orgs,
    { invoiceIds },
    env,
  );
}

/**
 * Attach the payer view to a legacy invoice page: rows outside the allowed
 * item set are dropped (never zeroed or defaulted) and every refusal is
 * carried next to the allowed rows as `payer_item_refusals`. Null view (flag
 * off or staff): the page is returned unchanged, without the extra field.
 */
export function withPayerItemRefusals<
  TPage extends { data: Array<{ id: string }> },
>(
  page: TPage,
  view: PayerObligationView | null,
): TPage | (TPage & { payer_item_refusals: PayerItemRefusal[] }) {
  if (!view) return page;
  const allowed = new Set(view.items.map((i) => i.invoice_id));
  return {
    ...page,
    data: page.data.filter((row) => allowed.has(row.id)),
    payer_item_refusals: view.refusals,
  };
}
