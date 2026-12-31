import { Prisma } from '@prisma/client';
import { lockFinanceTenantWriter } from '../../finance/finance-exact-relation-guard.helper';
import { TERMINAL_CREDIT_STATUSES } from '../../finance/invoice-status';
import { splitAlreadyBilled } from './finance-obligation-billed.helper';
import type { FrozenFeeLine } from './finance-obligation-capture.helper';

type Tx = Prisma.TransactionClient;

/**
 * features/feature-19 FR-019.a: the one identity, check and write of a fee
 * charge. Every route that bills a fee structure or a fee item goes through
 * them, so none bills what another already billed.
 */
export interface ChargePlace {
  tenantId: string;
  organizationId: string;
  studentId: string;
  academicYearId: string;
  termId: string | null;
  /** The fee policy issuing; null for a charge that has none. */
  policyId: string | null;
  /** A draft now being issued: the fee lines alone are checked, without it. */
  draftId?: string;
}

export type ChargeRefusal =
  'existing_obligation' | 'unrecorded_fee_replacement';

export interface ChargeCheck {
  refusal: ChargeRefusal | null;
  /** The policy already holds an open bill of this learner for the term. */
  openPolicyBill: boolean;
  due: FrozenFeeLine[];
  /** Names of the refused or already billed fees. */
  billed: string[];
  invoiceNumber?: string;
}

/**
 * Takes the finance writer lock, so call it in the transaction that writes.
 * `billed` not empty means part of the charge was billed before: a caller that
 * cannot bill the rest alone refuses the whole of it.
 */
export async function checkCharges(
  tx: Tx,
  at: ChargePlace,
  lines: readonly FrozenFeeLine[],
): Promise<ChargeCheck> {
  await lockFinanceTenantWriter(tx, at.tenantId);
  if (at.policyId !== null && !at.draftId) {
    const open = await tx.invoices.findFirst({
      where: {
        tenant_id: at.tenantId,
        organization_id: at.organizationId,
        student_id: at.studentId,
        fee_policy_versions: { is: { policy_id: at.policyId } },
        term_id: at.termId,
        deleted_at: null,
        status: { notIn: TERMINAL_CREDIT_STATUSES },
      },
      select: { invoice_number: true },
    });
    if (open) {
      return {
        refusal: 'existing_obligation',
        openPolicyBill: true,
        invoiceNumber: open.invoice_number,
        due: [],
        billed: [],
      };
    }
  }
  const { due, billed, unrecorded, invoiceNumber } = await splitAlreadyBilled(
    tx,
    at,
    lines,
  );
  const named = unrecorded.length > 0 ? unrecorded : billed;
  let refusal: ChargeRefusal | null = null;
  if (unrecorded.length > 0) refusal = 'unrecorded_fee_replacement';
  else if (due.length === 0) refusal = 'existing_obligation';
  return {
    refusal,
    openPolicyBill: false,
    invoiceNumber,
    due,
    billed: named.map((line) => line.name),
  };
}

export interface Charge {
  /** The invoice id: the same intent can never write a second invoice. */
  intentId: string;
  invoiceNumber?: string;
  lines: readonly FrozenFeeLine[];
  total: Prisma.Decimal;
  currency: string;
  issueDate: Date;
  dueDate: Date;
  versionId: string | null;
  actorId: string;
}

/** One `pending` invoice with each line's fee identity; nothing is paid. */
export function writeCharge(tx: Tx, at: ChargePlace, charge: Charge) {
  return tx.invoices.create({
    data: {
      id: charge.intentId,
      tenant_id: at.tenantId,
      organization_id: at.organizationId,
      invoice_number: charge.invoiceNumber ?? `OB-${charge.intentId}`,
      student_id: at.studentId,
      academic_year_id: at.academicYearId,
      term_id: at.termId,
      issue_date: charge.issueDate,
      issued_date: charge.issueDate,
      due_date: charge.dueDate,
      subtotal: charge.total,
      discount_amount: new Prisma.Decimal(0),
      total_amount: charge.total,
      amount_paid: new Prisma.Decimal(0),
      balance: charge.total,
      status: 'pending',
      currency: charge.currency,
      fee_policy_version_id: charge.versionId,
      created_by: charge.actorId,
      invoiceItems: {
        create: charge.lines.map((line) => ({
          tenant_id: at.tenantId,
          description: line.name,
          fee_structure_id: line.fee_structure_id,
          source_fee_item_id: line.fee_item_id,
          quantity: 1,
          unit_price: new Prisma.Decimal(line.amount),
          amount: new Prisma.Decimal(line.amount),
        })),
      },
    },
    select: {
      id: true,
      invoice_number: true,
      fee_policy_version_id: true,
      currency: true,
      total_amount: true,
      due_date: true,
      status: true,
    },
  });
}
