import { PrismaService } from '../prisma/prisma.service';
import { validateParentChildAccess } from '../common/guards/parent-child.guard';
import { resolveCallerRoles } from './payments-roles.util';

export interface ChargeContext {
  studentId: string;
  balance: number;
  currency: string;
}

/**
 * Resolve a fee invoice's outstanding balance + currency, tenant-scoped, for a
 * payment-gateway charge. Returns null when the invoice is not in the tenant.
 * Shared by the student-fee gateway initiators so the charged amount and
 * currency are anchored to the invoice, not to client-supplied values.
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
    },
  });
  if (!inv) return null;
  const balance =
    Math.round(
      (Number(inv.total_amount) - (Number(inv.amount_paid) || 0)) * 100,
    ) / 100;
  return {
    studentId: inv.student_id,
    balance: Math.max(0, balance),
    currency: (inv.currency || 'KES').toLowerCase(),
  };
}

/**
 * A client-supplied charge amount is valid only when positive and not exceeding
 * the invoice's outstanding balance (a tiny epsilon tolerates float rounding).
 * Blocks both zero/negative amounts and overcharging beyond what is owed.
 */
export function isValidChargeAmount(amount: number, balance: number): boolean {
  return Number.isFinite(amount) && amount > 0 && amount <= balance + 0.001;
}

// Stripe expects the charge amount in the currency's smallest unit, but the
// multiplier is NOT always 100. ZERO-DECIMAL currencies have no minor unit and
// are billed in the MAJOR unit — multiplying by 100 overcharges 100x. This hits
// the African market directly: UGX (Uganda), RWF (Rwanda), XOF (8 WAEMU
// countries), XAF (6 CEMAC countries), GNF, KMF, MGA, DJF, BIF are all
// zero-decimal. THREE-DECIMAL currencies bill in thousandths but Stripe requires
// the integer to be a multiple of 10.
const STRIPE_ZERO_DECIMAL = new Set([
  'bif',
  'clp',
  'djf',
  'gnf',
  'jpy',
  'kmf',
  'krw',
  'mga',
  'pyg',
  'rwf',
  'ugx',
  'vnd',
  'vuv',
  'xaf',
  'xof',
  'xpf',
]);
const STRIPE_THREE_DECIMAL = new Set(['bhd', 'jod', 'kwd', 'omr', 'tnd']);

/**
 * Convert a major-unit amount to the Stripe smallest-currency-unit integer for
 * the given currency. Zero-decimal -> rounded as-is; three-decimal -> x1000
 * rounded to the nearest 10 (Stripe requirement); everything else -> x100.
 * `currency` may be any case (the invoice ctx lowercases it already).
 */
export function toStripeMinorUnit(amount: number, currency: string): number {
  const c = (currency || '').toLowerCase();
  if (STRIPE_ZERO_DECIMAL.has(c)) return Math.round(amount);
  if (STRIPE_THREE_DECIMAL.has(c)) return Math.round((amount * 1000) / 10) * 10;
  return Math.round(amount * 100);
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
 * Resolves the caller's roles from the DB (never a trusted forwarded list) and
 * asserts via validateParentChildAccess against the student derived from the
 * tenant-scoped invoice (ctx.studentId — never a client body). Staff roles
 * (hierarchy level < 80) pass through; a non-linked parent/student gets 403.
 * Mirrors the sibling financial/ path (validateMpesaCharge).
 */
export async function assertCallerLinkedToInvoiceStudent(
  prisma: PrismaService,
  userId: string,
  tenantId: string,
  ctx: ChargeContext,
): Promise<void> {
  const roles = await resolveCallerRoles(prisma, userId, tenantId);
  await validateParentChildAccess(
    prisma,
    userId,
    ctx.studentId,
    roles,
    tenantId,
  );
}
