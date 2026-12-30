import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { validateParentChildAccess } from '../common/guards/parent-child.guard';
import { resolvePaymentAuthorizedRoles } from './payments-roles.util';
import {
  payerInvoiceRefusal,
  resolveAccessibleStudentIds,
} from './payments-scope.util';
import {
  normalizeInvoiceStatus,
  OUTSTANDING_INVOICE_STATUSES,
} from './invoice-status';
import { Prisma } from '@prisma/client';
import { readFinanceCohortSnapshot } from './finance-relation-integrity-preflight.helper';
import { lockAndAssertInvoiceRelations } from './finance-exact-relation-guard.helper';
import { requireExplicitCurrency } from './currency-default';
import { minorUnitsFromMoney } from './exact-decimal.helper';
import { financeForbidden } from './finance-refusal';
import { chargeableBalance } from './finance-chargeable-balance.helper';

export interface ChargeContext {
  studentId: string;
  organizationId: string | null;
  balance: Prisma.Decimal;
  currency: string;
  /** FR-021: the invoice being settled, for the per-item payer check. */
  invoiceId?: string;
}

const INVOICE_CHARGE_SELECT = {
  student_id: true,
  total_amount: true,
  amount_paid: true,
  currency: true,
  status: true,
  organization_id: true,
  students: { select: { organization_id: true } },
} as const;

/** The chargeable balance: shared obligation headroom, aid included. */
function balanceOf(
  tx: Prisma.TransactionClient,
  tenantId: string,
  invoiceId: string,
  inv: {
    total_amount: Prisma.Decimal.Value | null;
    amount_paid: Prisma.Decimal.Value | null;
    organization_id: string | null;
    students?: { organization_id: string | null } | null;
  },
): Promise<Prisma.Decimal> {
  return chargeableBalance(tx, {
    tenantId,
    invoiceId,
    organizationId: inv.organization_id ?? inv.students?.organization_id,
    totalAmount: inv.total_amount,
    amountPaid: inv.amount_paid,
  });
}

/**
 * Only issued, still-owing fee invoices are payable. This positive allowlist
 * excludes draft (not yet issued), settled, written-off, refunded, and unknown
 * states so a gateway cannot collect cash before an obligation is real or
 * resurrect one after it closes.
 */
const PAYABLE_INVOICE_STATUSES = new Set<string>(OUTSTANDING_INVOICE_STATUSES);

/**
 * Resolve a fee invoice's outstanding balance + currency, tenant-scoped, for a
 * payment-gateway charge. Returns null when the invoice is not in the tenant OR
 * is not in an issued, outstanding state. Shared by ALL student-fee gateway
 * initiators (bank / momo / mpesa / stripe) so the charged amount and currency
 * are anchored to the invoice, never to client-supplied values, and a closed
 * invoice can never be re-charged.
 */
export async function resolveChargeContext(
  prisma: PrismaService,
  tenantId: string,
  invoiceId: string,
): Promise<ChargeContext | null> {
  const snapshot = await readFinanceCohortSnapshot(
    prisma,
    {
      tenantId,
      context: 'Gateway invoice charge lookup',
      invoiceFilter: Prisma.sql`AND integrity_base_invoice.id = ${invoiceId}::uuid`,
    },
    async (tx) => {
      const row = await tx.invoices.findFirst({
        where: { id: invoiceId, tenant_id: tenantId, deleted_at: null },
        select: INVOICE_CHARGE_SELECT,
      });
      // Only a payable invoice needs its (aid-aware) balance computed.
      return row &&
        PAYABLE_INVOICE_STATUSES.has(normalizeInvoiceStatus(row.status))
        ? { row, balance: await balanceOf(tx, tenantId, invoiceId, row) }
        : null;
    },
  );
  // Non-payable invoices are unresolvable to callers, including draft/unknown.
  if (!snapshot) return null;
  const { row: inv, balance } = snapshot;
  return {
    studentId: inv.student_id,
    organizationId: inv.organization_id ?? null,
    balance,
    // FR-009: the charge is denominated in the invoice's own recorded
    // currency; a missing one is refused (422), never assumed to be KES.
    currency: requireExplicitCurrency(inv.currency, 'invoice').toLowerCase(),
    invoiceId,
  };
}

/**
 * Re-derive a payable invoice while holding its complete relation graph lock.
 * Provider initiation uses this variant inside the transaction that reserves
 * the invoice and persists its local attempt, so detached lookup values can
 * never become the student, organization, currency, or balance of a new row.
 */
export async function resolveLockedChargeContext(
  tx: Prisma.TransactionClient,
  tenantId: string,
  invoiceId: string,
): Promise<ChargeContext | null> {
  await lockAndAssertInvoiceRelations(tx, {
    tenantId,
    invoiceId,
    context: 'Locked gateway invoice charge',
  });
  const inv = await tx.invoices.findFirst({
    where: { id: invoiceId, tenant_id: tenantId, deleted_at: null },
    select: INVOICE_CHARGE_SELECT,
  });
  if (
    !inv ||
    !PAYABLE_INVOICE_STATUSES.has(normalizeInvoiceStatus(inv.status))
  ) {
    return null;
  }
  return {
    studentId: inv.student_id,
    organizationId: inv.organization_id ?? null,
    balance: await balanceOf(tx, tenantId, invoiceId, inv),
    // FR-009: the charge is denominated in the invoice's own recorded
    // currency; a missing one is refused (422), never assumed to be KES.
    currency: requireExplicitCurrency(inv.currency, 'invoice').toLowerCase(),
    invoiceId,
  };
}

/**
 * Hold the exact authorization rows while checking family ownership. Invoice
 * locks alone keep the target student stable, but without these locks a live
 * guardian link or route-authorizing role could be revoked between the check
 * and the local payment write.
 */
export async function lockAndAssertCallerLinkedToInvoiceStudent(
  tx: Prisma.TransactionClient,
  userId: string,
  tenantId: string,
  ctx: ChargeContext,
  authorizedRoles?: string[],
): Promise<void> {
  await tx.$queryRaw(Prisma.sql`
    WITH locked_roles AS MATERIALIZED (
      SELECT role.id
      FROM user_roles role
      WHERE role.user_id = ${userId}::uuid
        AND role.tenant_id = ${tenantId}::uuid
      FOR SHARE OF role
    ),
    locked_self AS MATERIALIZED (
      SELECT student.id
      FROM students student
      WHERE student.id = ${ctx.studentId}::uuid
        AND student.profile_id = ${userId}::uuid
        AND student.tenant_id = ${tenantId}::uuid
      FOR SHARE OF student
    ),
    locked_guardians AS MATERIALIZED (
      SELECT guardian.id
      FROM guardians guardian
      WHERE guardian.user_id = ${userId}::uuid
        AND guardian.tenant_id = ${tenantId}::uuid
      FOR SHARE OF guardian
    ),
    locked_links AS MATERIALIZED (
      SELECT link.id
      FROM student_guardians link
      JOIN locked_guardians guardian ON guardian.id = link.guardian_id
      WHERE link.student_id = ${ctx.studentId}::uuid
        AND link.tenant_id = ${tenantId}::uuid
      FOR SHARE OF link
    )
    SELECT
      (SELECT count(*) FROM locked_roles) AS roles,
      (SELECT count(*) FROM locked_self) AS self_students,
      (SELECT count(*) FROM locked_guardians) AS guardians,
      (SELECT count(*) FROM locked_links) AS links
  `);
  await assertCallerLinkedToInvoiceStudent(
    tx as unknown as PrismaService,
    userId,
    tenantId,
    ctx,
    authorizedRoles,
  );
}

/**
 * A client-supplied charge amount is valid only when positive and not exceeding
 * the invoice's outstanding balance (a tiny epsilon tolerates float rounding).
 * Blocks both zero/negative amounts and overcharging beyond what is owed.
 */
export function isValidChargeAmount(
  amount: Prisma.Decimal.Value,
  balance: Prisma.Decimal.Value,
): boolean {
  try {
    const requested = new Prisma.Decimal(amount);
    // payments.amount is Decimal(15,2); reject a provider request that would
    // be rounded by the INSERT after the remote rail already accepted it.
    return (
      minorUnitsFromMoney(requested) !== null &&
      requested.greaterThan(0) &&
      requested.lessThanOrEqualTo(balance)
    );
  } catch {
    return false;
  }
}

/** M-Pesa/Daraja accepts only whole major units denominated in KES. */
export function isValidMpesaCharge(
  amount: Prisma.Decimal.Value,
  context: ChargeContext | null,
): context is ChargeContext {
  try {
    const requested = new Prisma.Decimal(amount);
    return (
      context?.currency === 'kes' &&
      requested.isInteger() &&
      requested.lessThanOrEqualTo(Number.MAX_SAFE_INTEGER) &&
      isValidChargeAmount(requested, context.balance)
    );
  } catch {
    return false;
  }
}

/**
 * R16-02: cross-family payment-authorization guard for the parent-reachable
 * gateway initiators (M-Pesa / MTN / Airtel MoMo / Stripe). A tenant-scoped
 * invoice lookup only proves the invoice exists in the caller's tenant — because
 * the Prisma DB role bypasses RLS, it does NOT prove a PARENT/STUDENT caller is
 * linked to the invoice's student. Without this a parent could POST any
 * enumerated same-tenant invoiceId from another family and (a) probe its balance
 * via the amount-vs-balance accept/reject and (b) raise a real STK push /
 * request-to-pay / PaymentIntent against a foreign student_id.
 *
 * Uses only the roles that RolesGuard matched for this payment route. Re-reading
 * every tenant role here is unsafe: an excluded secondary staff role would turn
 * a route-authorized PARENT into staff and bypass family ownership. The student
 * remains derived from the tenant-scoped invoice (never a client body).
 */
export async function assertCallerLinkedToInvoiceStudent(
  prisma: PrismaService,
  userId: string,
  tenantId: string,
  ctx: ChargeContext,
  authorizedRoles?: string[],
): Promise<void> {
  const roles = await resolvePaymentAuthorizedRoles(
    prisma,
    userId,
    tenantId,
    authorizedRoles,
    ctx.organizationId,
  );
  if (roles.length === 0) {
    throw financeForbidden('Payment authorization context is missing');
  }
  await validateParentChildAccess(
    prisma,
    userId,
    ctx.studentId,
    roles,
    tenantId,
  );
  // FR-021 / US-21.9: with identity.relationships ON, an end-user payer may
  // settle only an item delegated to them. A refused item is denied with the
  // same response as a missing family link (no per-item existence oracle).
  if (ctx.invoiceId) {
    const refusal = await payerInvoiceRefusal(
      prisma,
      userId,
      tenantId,
      roles,
      ctx.invoiceId,
    );
    if (refusal) {
      throw financeForbidden('Payment authorization context is missing');
    }
  }
}

/** Resolve an M-Pesa status only inside the caller's organization/family scope. */
export async function resolveMpesaPaymentStatus(
  prisma: PrismaService,
  userId: string,
  tenantId: string,
  checkoutRequestId: string,
  authorizedRoles?: string[],
) {
  const notFound = () =>
    new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Payment not found', {
      checkoutRequestId,
    });
  const payment = await readFinanceCohortSnapshot(
    prisma,
    {
      tenantId,
      context: 'M-Pesa payment status',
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
        },
        select: {
          id: true,
          status: true,
          receipt_number: true,
          metadata: true,
          student_id: true,
          organization_id: true,
          invoices: { select: { organization_id: true } },
        },
        orderBy: { payment_date: 'desc' },
      }),
  );
  if (!payment) throw notFound();
  const organizationId =
    payment.organization_id ?? payment.invoices?.organization_id ?? null;
  const roles = await resolvePaymentAuthorizedRoles(
    prisma,
    userId,
    tenantId,
    authorizedRoles,
    organizationId,
  );
  if (roles.length === 0) throw notFound();
  const studentIds = await resolveAccessibleStudentIds(
    prisma,
    userId,
    tenantId,
    roles,
  );
  if (studentIds !== null && !studentIds.includes(payment.student_id)) {
    throw notFound();
  }
  const {
    student_id: _studentId,
    organization_id: _orgId,
    invoices: _invoice,
    ...view
  } = payment;
  return view;
}
