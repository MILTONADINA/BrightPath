import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  resolveActorRoleRows,
  rolesEffectiveInOrganization,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { assertInvoiceBalanceInvariant } from './invoice-balance-invariant.helper';
import {
  applyCorrectionEffect,
  approverRolesFromSettings,
  assertDifferentApprover,
  assertHoldsApproverRole,
  outstandingOf,
} from './invoice-correction.helper';
import { invoiceOrganizationWhere } from './invoice-manual-settlement.helper';
import { OUTSTANDING_INVOICE_STATUSES } from './invoice-status';

export interface ApproveInvoiceCorrectionArgs {
  approverId: string;
  correctionId: string;
  note: string | null;
  scope: ActorOrganizationScope | undefined;
  tenantId: string;
}

/**
 * Approve one requested correction. The approver must differ from the preparer
 * and hold a school-configured finance-approver role at the invoice's school.
 * The base balance must still match, and the balance moves only by a
 * compare-and-set on the values read, so two corrections cannot both use the
 * same remaining value. A replay by the same approver returns the applied row.
 */
export async function approveInvoiceCorrection(
  prisma: PrismaService,
  args: ApproveInvoiceCorrectionArgs,
) {
  return prisma.$transaction((tx) => approveInTransaction(tx, args), {
    isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    timeout: 10_000,
  });
}

async function approveInTransaction(
  tx: Prisma.TransactionClient,
  args: ApproveInvoiceCorrectionArgs,
) {
  const { approverId, tenantId } = args;
  const row = await tx.invoice_corrections.findFirst({
    where: {
      id: args.correctionId,
      tenant_id: tenantId,
      ...invoiceOrganizationWhere(args.scope),
    },
  });
  if (!row) throw new NotFoundException('Invoice correction not found');
  if (row.status !== 'requested') {
    if (row.status === 'applied' && row.decided_by === approverId) {
      return { row, replayed: true };
    }
    throw new ConflictException(
      `Cannot approve an invoice correction with status '${row.status}'`,
    );
  }
  assertDifferentApprover(row.requested_by, approverId);

  const invoice = await tx.invoices.findFirst({
    where: {
      id: row.invoice_id,
      tenant_id: tenantId,
      deleted_at: null,
      ...invoiceOrganizationWhere(args.scope),
    },
  });
  if (!invoice) throw new NotFoundException('Invoice not found');
  // The request checked the status too; a void or refund since then closes the
  // invoice, and an approval must not reopen or mark it paid.
  if (!OUTSTANDING_INVOICE_STATUSES.some((s) => s === invoice.status)) {
    throw new ConflictException('Invoice is not open for correction');
  }

  const org = invoice.organization_id
    ? await tx.organizations.findFirst({
        where: { id: invoice.organization_id, tenant_id: tenantId },
        select: { settings: true },
      })
    : null;
  const approverRoles = approverRolesFromSettings(org?.settings ?? null);
  const heldRows = await resolveActorRoleRows(tx, tenantId, approverId);
  assertHoldsApproverRole(
    rolesEffectiveInOrganization(heldRows, invoice.organization_id),
    approverRoles,
  );

  const outstanding = outstandingOf(invoice);
  if (!outstanding.equals(new Prisma.Decimal(row.base_balance))) {
    throw new ConflictException(
      'Invoice balance changed since the correction was requested',
    );
  }
  const next = applyCorrectionEffect(
    outstanding,
    invoice.status,
    new Prisma.Decimal(row.amount),
  );

  const now = new Date();
  const claimed = await tx.invoice_corrections.updateMany({
    where: { id: row.id, tenant_id: tenantId, status: 'requested' },
    data: {
      status: 'applied',
      decided_by: approverId,
      decided_at: now,
      decision_note: args.note,
      updated_at: now,
    },
  });
  if (claimed.count !== 1) {
    throw new ConflictException('Invoice correction was decided concurrently');
  }
  // Compare-and-set on the balance and status that were read: a concurrent
  // correction or settlement on the same invoice fails closed here.
  const written = await tx.invoices.updateMany({
    where: {
      id: invoice.id,
      tenant_id: tenantId,
      status: invoice.status,
      balance:
        invoice.balance === null ? null : new Prisma.Decimal(invoice.balance),
    },
    data: { balance: next.balance, status: next.status, updated_at: now },
  });
  if (written.count !== 1) {
    throw new ConflictException('Invoice changed; reload and retry');
  }
  await assertInvoiceBalanceInvariant(tx, tenantId, invoice.id);

  await tx.audit_logs.create({
    data: {
      tenant_id: tenantId,
      user_id: approverId,
      action: 'UPDATE',
      resource_type: 'InvoiceCorrection',
      resource_id: row.id,
      school_id: invoice.organization_id,
      changes: {
        invoice_id: invoice.id,
        action: 'applied',
        amount: new Prisma.Decimal(row.amount).toFixed(2),
        balance_after: next.balance.toFixed(2),
      },
      status: 'success',
    },
  });
  const applied = await tx.invoice_corrections.findFirst({
    where: { id: row.id, tenant_id: tenantId },
  });
  return { row: applied, replayed: false };
}
