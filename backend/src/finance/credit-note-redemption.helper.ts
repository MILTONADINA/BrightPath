import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { creditLockedInvoiceOrFail } from './credit-note-apply.helper';
import {
  requireExplicitCurrency,
  sameExplicitCurrency,
} from './currency-default';
import {
  creditNoteOrganizationWhere,
  invoiceOrganizationWhere,
} from './finance-organization-scope.helper';
import {
  normalizeInvoiceStatus,
  OUTSTANDING_INVOICE_STATUSES,
} from './invoice-status';
import { creditNoteExpiryEligibility } from './credit-note-expiry.helper';
import { lockAndAssertInvoiceRelations } from './finance-exact-relation-guard.helper';
import { writeFinanceLegacyAudit } from './finance-legacy-audit.helper';

type RedemptionArgs = {
  tenantId: string;
  creditNoteId: string;
  invoiceId: string;
  amount: Prisma.Decimal.Value;
  clientRequestId?: string;
  actorId?: string;
  actorScope?: ActorOrganizationScope;
};

const money = (value: unknown) =>
  new Prisma.Decimal(value as Prisma.Decimal.Value).toDecimalPlaces(2);

function exactRedemptionAmount(value: Prisma.Decimal.Value) {
  const raw = new Prisma.Decimal(value);
  const amount = raw.toDecimalPlaces(2);
  if (!raw.equals(amount)) {
    throw new BadRequestException(
      'Credit-note amount must use the currency storage scale of 2 decimal places',
    );
  }
  if (!amount.greaterThan(0)) {
    throw new BadRequestException('Credit-note amount must be positive');
  }
  return amount;
}

function assertExactReplay(
  row: { credit_note_id: string; invoice_id: string; amount_applied: unknown },
  args: RedemptionArgs,
  amount: Prisma.Decimal,
) {
  if (
    row.credit_note_id !== args.creditNoteId ||
    row.invoice_id !== args.invoiceId ||
    !money(row.amount_applied).equals(amount)
  ) {
    throw new ConflictException(
      'clientRequestId was already used for a different credit-note redemption',
    );
  }
}

async function replayResult(
  prisma: Prisma.TransactionClient,
  args: RedemptionArgs,
  amount: Prisma.Decimal,
) {
  if (!args.clientRequestId) return null;
  const application = await prisma.credit_note_applications.findFirst({
    where: {
      id: args.clientRequestId,
      tenant_id: args.tenantId,
      credit_notes: {
        is: creditNoteOrganizationWhere(args.actorScope, args.tenantId),
      },
      invoices: {
        is: invoiceOrganizationWhere(args.actorScope, args.tenantId),
      },
    },
    select: {
      id: true,
      credit_note_id: true,
      invoice_id: true,
      amount_applied: true,
    },
  });
  if (!application) return null;
  assertExactReplay(application, args, amount);
  const invoice = await prisma.invoices.findFirst({
    where: {
      id: args.invoiceId,
      tenant_id: args.tenantId,
      deleted_at: null,
      ...invoiceOrganizationWhere(args.actorScope, args.tenantId),
    },
    select: { student_id: true, currency: true },
  });
  const note = await prisma.credit_notes.findFirst({
    where: {
      id: args.creditNoteId,
      tenant_id: args.tenantId,
      deleted_at: null,
      ...creditNoteOrganizationWhere(args.actorScope, args.tenantId),
    },
    select: {
      remaining_balance: true,
      status: true,
      student_id: true,
      currency: true,
    },
  });
  if (
    !invoice ||
    !note ||
    note.student_id !== invoice.student_id ||
    !sameExplicitCurrency(note.currency, invoice.currency)
  ) {
    throw new ConflictException(
      'The prior credit-note redemption is no longer accessible to this caller',
    );
  }
  return {
    success: true,
    applicationId: application.id,
    newBalance: money(note?.remaining_balance ?? 0).toFixed(2),
    currency: requireExplicitCurrency(note.currency, 'credit note'),
    creditNoteStatus: note?.status ?? 'used',
    replayed: true,
  };
}

export async function applyCreditNoteRedemption(
  prisma: PrismaService,
  args: RedemptionArgs,
) {
  const amount = exactRedemptionAmount(args.amount);
  const expiry = await creditNoteExpiryEligibility(prisma, args.tenantId);
  try {
    return await prisma.$transaction(async (tx) => {
      const lockedInvoice = await lockAndAssertInvoiceRelations(tx, {
        tenantId: args.tenantId,
        invoiceId: args.invoiceId,
        context: 'Credit-note redemption invoice',
        actorScope: args.actorScope,
      });
      const replay = await replayResult(tx, args, amount);
      if (replay) return replay;
      const invoice = await tx.invoices.findFirst({
        where: {
          id: args.invoiceId,
          tenant_id: args.tenantId,
          deleted_at: null,
          ...invoiceOrganizationWhere(args.actorScope, args.tenantId),
        },
        select: {
          id: true,
          status: true,
          student_id: true,
          currency: true,
          organization_id: true,
        },
      });
      if (!invoice) {
        throw new NotFoundException(`Invoice ${args.invoiceId} not found`);
      }
      const invoiceStatus = normalizeInvoiceStatus(invoice.status);
      if (!OUTSTANDING_INVOICE_STATUSES.includes(invoiceStatus as never)) {
        throw new BadRequestException(
          `Invoice ${args.invoiceId} is ${invoiceStatus || 'unknown'} and cannot receive a credit note`,
        );
      }
      const note = await tx.credit_notes.findFirst({
        where: {
          id: args.creditNoteId,
          tenant_id: args.tenantId,
          deleted_at: null,
          status: 'active',
          remaining_balance: { gt: 0 },
          ...creditNoteOrganizationWhere(args.actorScope, args.tenantId),
          ...expiry,
        },
        select: { student_id: true, currency: true },
      });
      if (!note) {
        throw new NotFoundException(
          `Credit note ${args.creditNoteId} not found`,
        );
      }
      if (note.student_id !== invoice.student_id) {
        throw new BadRequestException(
          'Credit note student does not match the invoice student',
        );
      }
      if (
        // FR-009: an unrecorded unit on either side never matches.
        !sameExplicitCurrency(note.currency, invoice.currency)
      ) {
        throw new BadRequestException(
          'Credit note currency does not match the invoice currency',
        );
      }
      const dec = await tx.credit_notes.updateMany({
        where: {
          id: args.creditNoteId,
          tenant_id: args.tenantId,
          status: 'active',
          remaining_balance: { gte: amount },
          deleted_at: null,
          ...creditNoteOrganizationWhere(args.actorScope, args.tenantId),
          ...expiry,
        },
        data: {
          remaining_balance: { decrement: amount },
          updated_at: new Date(),
        },
      });
      if (dec.count !== 1) {
        const existing = await tx.credit_notes.findFirst({
          where: {
            id: args.creditNoteId,
            tenant_id: args.tenantId,
            deleted_at: null,
            ...creditNoteOrganizationWhere(args.actorScope, args.tenantId),
            ...expiry,
          },
          select: { remaining_balance: true, status: true },
        });
        if (
          existing?.status === 'active' &&
          money(existing.remaining_balance).lessThan(amount)
        ) {
          throw new BadRequestException(
            `Insufficient credit note balance: requested ${amount.toFixed(2)}, available ${money(existing.remaining_balance).toFixed(2)}`,
          );
        }
        throw new ConflictException(
          'Credit note became unavailable while it was being redeemed; no credit was consumed',
        );
      }
      const after = await tx.credit_notes.findFirst({
        where: {
          id: args.creditNoteId,
          tenant_id: args.tenantId,
          deleted_at: null,
          ...creditNoteOrganizationWhere(args.actorScope, args.tenantId),
          ...expiry,
        },
        select: { remaining_balance: true },
      });
      if (!after) {
        throw new ConflictException(
          'Credit note became unavailable while it was being redeemed; no credit was consumed',
        );
      }
      const balance = money(after.remaining_balance);
      const status = balance.lessThanOrEqualTo(0) ? 'used' : 'active';
      if (status === 'used') {
        const finalized = await tx.credit_notes.updateMany({
          where: {
            id: args.creditNoteId,
            tenant_id: args.tenantId,
            deleted_at: null,
            status: 'active',
            ...creditNoteOrganizationWhere(args.actorScope, args.tenantId),
            ...expiry,
          },
          data: { status, updated_at: new Date() },
        });
        if (finalized.count !== 1) {
          throw new ConflictException(
            'Credit note became unavailable while it was being redeemed; no credit was consumed',
          );
        }
      }
      const application = await tx.credit_note_applications.create({
        data: {
          ...(args.clientRequestId ? { id: args.clientRequestId } : {}),
          tenant_id: args.tenantId,
          credit_note_id: args.creditNoteId,
          invoice_id: args.invoiceId,
          amount_applied: amount,
          applied_by: args.actorId,
        },
        select: { id: true },
      });
      // FR-018: a ledger credit fact, never an amount_paid increment.
      await creditLockedInvoiceOrFail(tx, lockedInvoice, amount, {
        creditNoteId: args.creditNoteId,
        applicationId: application.id,
        currency: requireExplicitCurrency(note.currency, 'credit note'),
        actorId: args.actorId,
      });
      // FR-004: the redemption and its audit fact commit or roll back
      // together; opaque ids only (no amount, currency or payer data).
      await writeFinanceLegacyAudit(tx, {
        tenantId: args.tenantId,
        actorId: args.actorId,
        resourceType: 'CreditNoteApplication',
        resourceId: application.id,
        organizationId: invoice.organization_id,
        action: 'finance.credit_note.redeemed',
      });
      return {
        success: true,
        applicationId: application.id,
        newBalance: balance.toFixed(2),
        currency: requireExplicitCurrency(note.currency, 'credit note'),
        creditNoteStatus: status,
        replayed: false,
      };
    });
  } catch (error) {
    if ((error as { code?: string })?.code === 'P2002') {
      const replay = await prisma.$transaction(async (tx) => {
        await lockAndAssertInvoiceRelations(tx, {
          tenantId: args.tenantId,
          invoiceId: args.invoiceId,
          context: 'Credit-note redemption replay invoice',
          actorScope: args.actorScope,
        });
        return replayResult(tx, args, amount);
      });
      if (replay) return replay;
      throw new ConflictException(
        'clientRequestId is already in use or is not accessible to this caller',
      );
    }
    throw error;
  }
}
