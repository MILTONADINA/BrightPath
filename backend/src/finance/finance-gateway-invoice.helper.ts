import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { validateParentChildAccess } from '../common/guards/parent-child.guard';
import { resolvePaymentAuthorizedRoles } from './payments-roles.util';
import { resolveAccessibleStudentIds } from './payments-scope.util';
import {
  normalizeInvoiceStatus,
  OUTSTANDING_INVOICE_STATUSES,
} from './invoice-status';
import { Prisma } from '@prisma/client';

export interface ChargeContext {
  studentId: string;
  organizationId: string | null;
  balance: Prisma.Decimal;
  currency: string;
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
  const inv = await prisma.invoices.findFirst({
    where: { id: invoiceId, tenant_id: tenantId, deleted_at: null },
    select: {
      student_id: true,
      total_amount: true,
      amount_paid: true,
      currency: true,
      status: true,
      organization_id: true,
    },
  });
  if (!inv) return null;
  // Non-payable invoices are unresolvable to callers, including draft/unknown.
  if (!PAYABLE_INVOICE_STATUSES.has(normalizeInvoiceStatus(inv.status))) {
    return null;
  }
  const balance = Prisma.Decimal.max(
    new Prisma.Decimal(inv.total_amount ?? 0).minus(inv.amount_paid ?? 0),
    0,
  );
  return {
    studentId: inv.student_id,
    organizationId: inv.organization_id ?? null,
    balance,
    currency: (inv.currency || 'KES').toLowerCase(),
  };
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
    return requested.greaterThan(0) && requested.lessThanOrEqualTo(balance);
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
    throw new ForbiddenException('Payment authorization context is missing');
  }
  await validateParentChildAccess(
    prisma,
    userId,
    ctx.studentId,
    roles,
    tenantId,
  );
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
  const payment = await prisma.payments.findFirst({
    where: {
      tenant_id: tenantId,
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
  });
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
