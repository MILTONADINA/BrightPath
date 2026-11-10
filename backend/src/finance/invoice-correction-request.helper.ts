import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { DEFAULT_CURRENCY } from './currency-default';
import {
  invoiceOrganizationWhere,
  parseSettlementAmount,
} from './invoice-manual-settlement.helper';
import {
  correctionRequestDigest,
  outstandingOf,
} from './invoice-correction.helper';
import { OUTSTANDING_INVOICE_STATUSES } from './invoice-status';
import type { RequestInvoiceCorrectionDto } from './dto/invoice-correction.dto';

export interface RequestInvoiceCorrectionArgs {
  userId: string;
  invoiceId: string;
  dto: RequestInvoiceCorrectionDto;
  idempotencyKey: string;
  scope: ActorOrganizationScope | undefined;
  tenantId: string;
}

/**
 * Request one correction against the balance the preparer read. The request is
 * refused unless the invoice is open, the currency matches and the stated base
 * still equals the outstanding balance. A retry with the same key and body
 * returns the first request; a different body under that key is refused.
 */
export async function requestInvoiceCorrection(
  prisma: PrismaService,
  args: RequestInvoiceCorrectionArgs,
) {
  const amount = parseSettlementAmount(args.dto.amount);
  const base = parseSettlementAmount(args.dto.base_balance);
  const reason = args.dto.reason.trim();
  const digest = correctionRequestDigest({
    invoiceId: args.invoiceId,
    amount: amount.toFixed(2),
    currency: args.dto.currency,
    baseBalance: base.toFixed(2),
    reason,
  });
  try {
    return await prisma.$transaction(
      (tx) =>
        requestInTransaction(tx, {
          ...args,
          amount,
          base,
          reason,
          digest,
          currency: args.dto.currency,
        }),
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        timeout: 10_000,
      },
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      (error.code === 'P2002' || error.code === 'P2034')
    ) {
      throw new ConflictException(
        'This correction is already being recorded; retry with the same idempotency key',
      );
    }
    throw error;
  }
}

async function requestInTransaction(
  tx: Prisma.TransactionClient,
  args: RequestInvoiceCorrectionArgs & {
    amount: Prisma.Decimal;
    base: Prisma.Decimal;
    reason: string;
    digest: string;
    currency: string;
  },
) {
  const { tenantId } = args;
  const invoice = await tx.invoices.findFirst({
    where: {
      id: args.invoiceId,
      tenant_id: tenantId,
      deleted_at: null,
      ...invoiceOrganizationWhere(args.scope),
    },
  });
  if (!invoice) throw new NotFoundException('Invoice not found');

  const replayed = await tx.invoice_corrections.findFirst({
    where: { tenant_id: tenantId, idempotency_key: args.idempotencyKey },
  });
  if (replayed) {
    if (replayed.request_digest !== args.digest) {
      throw new ConflictException(
        'Idempotency key was already used for a different correction',
      );
    }
    return { row: replayed, created: false };
  }

  if (!OUTSTANDING_INVOICE_STATUSES.some((s) => s === invoice.status)) {
    throw new ConflictException('Invoice is not open for correction');
  }
  if ((invoice.currency ?? DEFAULT_CURRENCY) !== args.currency) {
    throw new ConflictException(
      'Correction currency does not match the invoice currency',
    );
  }
  const outstanding = outstandingOf(invoice);
  if (!outstanding.equals(args.base)) {
    throw new ConflictException('Invoice balance changed; reload and retry');
  }
  if (args.amount.greaterThan(outstanding)) {
    throw new ConflictException(
      'Correction amount exceeds the outstanding balance of this invoice',
    );
  }

  const row = await tx.invoice_corrections.create({
    data: {
      id: randomUUID(),
      tenant_id: tenantId,
      organization_id: invoice.organization_id,
      invoice_id: invoice.id,
      amount: args.amount,
      currency: args.currency,
      base_balance: args.base,
      reason: args.reason,
      status: 'requested',
      idempotency_key: args.idempotencyKey,
      request_digest: args.digest,
      requested_by: args.userId,
    },
  });
  // INV-MONEY-018: the request's audit row commits with the request.
  await tx.audit_logs.create({
    data: {
      tenant_id: tenantId,
      user_id: args.userId,
      action: 'CREATE',
      resource_type: 'InvoiceCorrection',
      resource_id: row.id,
      school_id: invoice.organization_id,
      changes: {
        invoice_id: invoice.id,
        amount: args.amount.toFixed(2),
        currency: args.currency,
      },
      status: 'success',
    },
  });
  return { row, created: true };
}
