import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  lockAndAssertInvoiceRelations,
  lockAndAssertPaymentRelations,
} from './finance-exact-relation-guard.helper';

type BankTransferIdentity = {
  tenantId: string;
  invoiceId: string;
  studentId: string;
  organizationId: string | null;
  amount: Prisma.Decimal;
  currency: string;
  reference: string;
  paymentDate: Date;
  nowMs: number;
  notes?: string;
  bankAccountId?: string;
};

export function normalizeBankTransferReference(raw: string): string {
  const reference = raw
    .normalize('NFKC')
    .trim()
    .replace(/\s+/g, ' ')
    .toUpperCase();
  if (!reference || reference.length > 255) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'A valid bank transaction reference is required',
    );
  }
  return reference;
}

const sameTransfer = (
  row: {
    invoice_id: string | null;
    student_id: string;
    amount: Prisma.Decimal;
    currency: string | null;
    payment_method: string;
    notes: string | null;
    deleted_at: Date | null;
    metadata: Prisma.JsonValue | null;
  },
  args: BankTransferIdentity,
): boolean =>
  row.deleted_at === null &&
  row.payment_method === 'bank_transfer' &&
  row.notes === (args.notes ?? null) &&
  row.invoice_id === args.invoiceId &&
  row.student_id === args.studentId &&
  new Prisma.Decimal(row.amount).equals(args.amount) &&
  (row.currency ?? '').toUpperCase() === args.currency &&
  storedBankAccountId(row.metadata) === (args.bankAccountId ?? null);

function storedBankAccountId(metadata: Prisma.JsonValue | null): string | null {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
    return null;
  }
  const value = (metadata as Record<string, unknown>).bank_account_id;
  return typeof value === 'string' && value ? value : null;
}

/**
 * Serialize on an applied PostgreSQL primitive before reading or inserting.
 * The tenant/reference uniqueness constraint is queued and therefore cannot be
 * correctness authority in the shipped schema. A transaction advisory lock is
 * held through commit, so the second writer observes the first writer's row and
 * replays it only when every immutable transfer identity field agrees.
 */
export async function createOrReplayBankTransfer(
  prisma: PrismaService,
  args: BankTransferIdentity,
): Promise<{ id: string; status: string }> {
  return prisma.$transaction(async (tx) => {
    const operationKey = `bank-transfer:${args.tenantId}:${args.reference}`;
    await tx.$executeRaw(
      Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${operationKey}, 0))`,
    );
    await lockAndAssertInvoiceRelations(tx, {
      tenantId: args.tenantId,
      invoiceId: args.invoiceId,
      context: 'Bank transfer invoice',
    });

    const existing = await tx.payments.findMany({
      where: {
        tenant_id: args.tenantId,
        payment_reference: args.reference,
      },
      orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
      take: 2,
      select: {
        id: true,
        invoice_id: true,
        student_id: true,
        amount: true,
        currency: true,
        payment_method: true,
        notes: true,
        status: true,
        deleted_at: true,
        metadata: true,
      },
    });
    if (existing.length === 1 && sameTransfer(existing[0], args)) {
      await lockAndAssertPaymentRelations(tx, {
        tenantId: args.tenantId,
        paymentId: existing[0].id,
        context: 'Bank transfer replay',
      });
      return { id: existing[0].id, status: existing[0].status };
    }
    if (existing.length > 0) {
      throw new DomainException(
        ErrorCode.PAYMENT_DUPLICATE,
        'Bank transaction reference is already attached to another payment',
        { paymentReference: args.reference },
      );
    }

    const created = await tx.payments.create({
      data: {
        tenant_id: args.tenantId,
        invoice_id: args.invoiceId,
        student_id: args.studentId,
        organization_id: args.organizationId,
        amount: args.amount,
        currency: args.currency,
        payment_method: 'bank_transfer',
        payment_reference: args.reference,
        receipt_number: `BT-${args.nowMs}-${randomUUID().slice(0, 8)}`,
        payment_date: args.paymentDate,
        status: 'pending',
        notes: args.notes ?? null,
        metadata: args.bankAccountId
          ? { bank_account_id: args.bankAccountId }
          : undefined,
      },
      select: { id: true, status: true },
    });
    await lockAndAssertPaymentRelations(tx, {
      tenantId: args.tenantId,
      paymentId: created.id,
      context: 'Created bank transfer',
    });
    return { id: created.id, status: created.status };
  });
}
