import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { validateParentChildAccess } from '../common/guards/parent-child.guard';
import { resolvePaymentAuthorizedRoles } from './payments-roles.util';
import {
  normalizeInvoiceStatus,
  OUTSTANDING_INVOICE_STATUSES,
} from './invoice-status';

export interface ChargeContext {
  studentId: string;
  balance: number; // justified: Prisma Decimal converted once at the gateway boundary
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
    },
  });
  if (!inv) return null;
  // Non-payable invoices are unresolvable to callers, including draft/unknown.
  if (!PAYABLE_INVOICE_STATUSES.has(normalizeInvoiceStatus(inv.status))) {
    return null;
  }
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
export function isValidChargeAmount(
  amount: number, // justified: provider-bound value already converted from Decimal
  balance: number, // justified: invoice Decimal converted by resolveChargeContext
): boolean {
  return Number.isFinite(amount) && amount > 0 && amount <= balance + 0.001;
}

/** M-Pesa/Daraja accepts only whole major units denominated in KES. */
export function isValidMpesaCharge(
  amount: number, // justified: whole-unit provider amount, validated as a safe integer
  context: ChargeContext | null,
): context is ChargeContext {
  return (
    context?.currency === 'kes' &&
    Number.isSafeInteger(amount) &&
    isValidChargeAmount(amount, context.balance)
  );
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
export function toStripeMinorUnit(
  amount: number, // justified: converted provider-bound major units
  currency: string,
): number {
  const c = (currency || '').toLowerCase();
  if (STRIPE_ZERO_DECIMAL.has(c)) return Math.round(amount);
  if (STRIPE_THREE_DECIMAL.has(c)) return Math.round((amount * 1000) / 10) * 10;
  return Math.round(amount * 100);
}

/**
 * Return one lossless provider/local amount pair, or null when Stripe would
 * round the requested major-unit value. A rejected value must never reach the
 * provider or the local pending-payment ledger.
 */
export function exactStripeChargeAmount(
  amount: number,
  currency: string,
): { minorUnit: number; majorUnit: number } | null {
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const code = (currency || '').toLowerCase();
  const providerDigits = STRIPE_ZERO_DECIMAL.has(code)
    ? 0
    : STRIPE_THREE_DECIMAL.has(code)
      ? 3
      : 2;
  // Stripe's three-decimal currencies require the provider integer to be a
  // multiple of ten, so both they and ordinary currencies accept at most two
  // major-unit decimal places. Parse the validated JSON number's decimal text
  // into an integer; no floating-point money multiplication or rounding.
  const acceptedDigits = providerDigits === 0 ? 0 : 2;
  const text = amount.toString();
  if (text.includes('e') || text.includes('E')) return null;
  const [whole, fraction = ''] = text.split('.');
  if (fraction.length > acceptedDigits) return null;
  const acceptedFraction = fraction.padEnd(acceptedDigits, '0');
  const providerFraction = acceptedFraction.padEnd(providerDigits, '0');
  const minorText = `${whole}${providerFraction}`.replace(/^0+(?=\d)/, '');
  const minorUnit = Number(BigInt(minorText || '0'));
  if (!Number.isSafeInteger(minorUnit)) return null;
  return { minorUnit, majorUnit: amount };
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
