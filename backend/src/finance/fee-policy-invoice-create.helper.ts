import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import type { FeePolicyLine } from './fee-policy-publish.helper';
import {
  issuedInvoiceNumber,
  sumFeeLines,
} from './fee-policy-invoice-issue.helper';
import type { IssueTarget } from './fee-policy-invoice-targets.helper';
import { assertInvoiceBalanceInvariant } from './invoice-balance-invariant.helper';

/**
 * Writes one invoice, its pinned lines and its audit row inside the caller's
 * transaction (INV-MONEY-018). Lines copy the frozen name and amount.
 */
export async function createIssuedInvoice(
  tx: Prisma.TransactionClient,
  args: {
    userId: string;
    tenantId: string;
    versionId: string;
    academicYearId: string;
    currency: string;
    issueDate: string;
    dueDate: string;
    lines: FeePolicyLine[];
    target: IssueTarget;
  },
) {
  const { userId, tenantId, versionId, lines, target } = args;
  const subtotal = sumFeeLines(lines);
  const invoiceId = randomUUID();
  const invoiceNumber = issuedInvoiceNumber(args.issueDate, randomUUID());
  await tx.invoices.create({
    data: {
      id: invoiceId,
      tenant_id: tenantId,
      invoice_number: invoiceNumber,
      student_id: target.student_id,
      academic_year_id: args.academicYearId,
      issue_date: new Date(`${args.issueDate}T00:00:00.000Z`),
      due_date: new Date(`${args.dueDate}T00:00:00.000Z`),
      subtotal,
      discount_amount: new Prisma.Decimal(0),
      total_amount: subtotal,
      amount_paid: new Prisma.Decimal(0),
      balance: subtotal,
      status: 'pending',
      currency: args.currency,
      created_by: userId,
      organization_id: target.organization_id,
      fee_policy_version_id: versionId,
    },
  });
  await tx.invoice_items.createMany({
    data: lines.map((line) => {
      const amount = new Prisma.Decimal(line.amount);
      return {
        tenant_id: tenantId,
        invoice_id: invoiceId,
        fee_structure_id: line.fee_structure_id,
        fee_policy_version_id: versionId,
        description: line.name.slice(0, 255),
        quantity: 1,
        unit_price: amount,
        amount,
      };
    }),
  });
  // INV-MONEY-018: the audit row commits or rolls back with the issued invoice.
  await tx.audit_logs.create({
    data: {
      tenant_id: tenantId,
      user_id: userId,
      action: 'CREATE',
      resource_type: 'Invoice',
      resource_id: invoiceId,
      school_id: target.organization_id,
      changes: {
        fee_policy_version_id: versionId,
        student_id: target.student_id,
        total_amount: subtotal.toFixed(2),
        line_count: lines.length,
      },
      status: 'success',
    },
  });
  await assertInvoiceBalanceInvariant(tx, tenantId, invoiceId);
  return {
    invoice_id: invoiceId,
    student_id: target.student_id,
    invoice_number: invoiceNumber,
    due_date: args.dueDate,
    total_amount: subtotal.toFixed(2),
  };
}
