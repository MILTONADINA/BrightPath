import { ConflictException, ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createHash } from 'crypto';

/**
 * The owner's default finance-approver roles for a school that has not
 * configured its own (OWNER-FINANCE-001). A role label grants nothing by itself:
 * the approver must also hold one of these at the invoice's school.
 */
export const DEFAULT_FINANCE_APPROVER_ROLES = [
  'bursar',
  'finance_manager',
  'school_admin',
] as const;

/**
 * The school's configured approver roles, from `organizations.settings`
 * (key `finance_approver_roles`). Absent or malformed config falls back to the
 * default. A configured empty list is honoured and means nobody can approve.
 */
export function approverRolesFromSettings(settings: unknown): string[] {
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) {
    return [...DEFAULT_FINANCE_APPROVER_ROLES];
  }
  const configured = (settings as Record<string, unknown>)
    .finance_approver_roles;
  if (!Array.isArray(configured)) return [...DEFAULT_FINANCE_APPROVER_ROLES];
  if (!configured.every((role) => typeof role === 'string')) {
    return [...DEFAULT_FINANCE_APPROVER_ROLES];
  }
  return [...new Set(configured)];
}

/** Separation of duties: the preparer of a correction can never approve it. */
export function assertDifferentApprover(
  preparerId: string,
  approverId: string,
): void {
  if (preparerId === approverId) {
    throw new ForbiddenException(
      'The approver of an invoice correction must differ from its preparer',
    );
  }
}

/** The approver must hold one of the school's finance-approver roles at that school. */
export function assertHoldsApproverRole(
  heldRoles: readonly string[],
  approverRoles: readonly string[],
): void {
  if (!heldRoles.some((role) => approverRoles.includes(role))) {
    throw new ForbiddenException(
      'The caller does not hold a finance-approver role for this school',
    );
  }
}

/** Outstanding amount: the stored balance, or total less paid where no balance is stored. */
export function outstandingOf(invoice: {
  total_amount: unknown;
  amount_paid: unknown;
  balance: unknown;
}): Prisma.Decimal {
  if (invoice.balance !== null && invoice.balance !== undefined) {
    return new Prisma.Decimal(invoice.balance as Prisma.Decimal.Value);
  }
  return new Prisma.Decimal(invoice.total_amount as Prisma.Decimal.Value).minus(
    new Prisma.Decimal((invoice.amount_paid ?? 0) as Prisma.Decimal.Value),
  );
}

/**
 * The invoice after one approved correction. A correction may not exceed what is
 * still owed (over-correction fails closed), and an invoice reduced to zero is paid.
 */
export function applyCorrectionEffect(
  outstanding: Prisma.Decimal,
  currentStatus: string,
  amount: Prisma.Decimal,
): { balance: Prisma.Decimal; status: string } {
  if (amount.greaterThan(outstanding)) {
    throw new ConflictException(
      'Correction amount exceeds the outstanding balance of this invoice',
    );
  }
  const balance = outstanding.minus(amount);
  return {
    balance,
    status: balance.isZero() ? 'paid' : currentStatus,
  };
}

/**
 * Digest of the request body, bound to the invoice and the stated base. A retry
 * with the same key must match it; a different body under the same key is refused.
 */
export function correctionRequestDigest(input: {
  invoiceId: string;
  amount: string;
  currency: string;
  baseBalance: string;
  reason: string;
}): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        input.invoiceId,
        input.amount,
        input.currency,
        input.baseBalance,
        input.reason,
      ]),
    )
    .digest('hex');
}
