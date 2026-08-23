import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { creditInvoiceOrFail } from './credit-note-apply.helper';
import { TERMINAL_CREDIT_STATUSES } from './invoice-status';
import {
  DEFAULT_CURRENCY,
  PLATFORM_DEFAULT_CURRENCY,
} from './currency-default';

@Injectable()
export class ReconciliationCreditService {
  constructor(private prisma: PrismaService) {}

  async createCreditNote(
    data: {
      tenantId: string;
      studentId: string;
      amount: Prisma.Decimal.Value;
      currency: string;
      reason?: string;
      refundId?: string;
      notes?: string;
      expiresAt?: Date;
    },
    // Join the caller's transaction when provided so an auto-created
    // overpayment credit note is atomic with the payment that triggered it.
    tx?: Prisma.TransactionClient,
  ) {
    return (tx ?? this.prisma).credit_notes.create({
      data: {
        tenant_id: data.tenantId,
        student_id: data.studentId,
        amount: data.amount,
        currency: data.currency,
        remaining_balance: data.amount,
        reason: data.reason,
        notes: data.notes,
        refund_id: data.refundId,
        status: 'active',
        expires_at: data.expiresAt,
      },
    });
  }

  async getCreditNotes(studentId: string, tenantId: string) {
    return this.prisma.credit_notes.findMany({
      where: {
        student_id: studentId,
        tenant_id: tenantId,
        status: 'active',
        remaining_balance: { gt: 0 },
        deleted_at: null,
      },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  async applyCreditNote(
    creditNoteId: string,
    invoiceId: string,
    amount: Prisma.Decimal.Value,
    tenantId: string,
  ) {
    const amt = new Prisma.Decimal(amount).toDecimalPlaces(2);
    return this.prisma.$transaction(async (tx) => {
      // R9-15: validate the target invoice exists in the caller's tenant
      // BEFORE consuming any credit. Without this, an invalid/cross-tenant
      // invoiceId would decrement the credit note and write a dangling
      // application row while no invoice ever receives the credit — silent
      // ledger destruction. Fail closed with 404 instead.
      const invoice = await tx.invoices.findFirst({
        where: { id: invoiceId, tenant_id: tenantId },
        select: { id: true, status: true, student_id: true, currency: true },
      });
      if (!invoice) {
        throw new NotFoundException(`Invoice ${invoiceId} not found`);
      }
      // Same-student + same-currency invariants (parity with the create +
      // recredit paths and applyPaymentToInvoiceRun): a credit note is minted
      // for one student in one currency, so applying it to a different
      // student's invoice pollutes the ledger, and crediting across currencies
      // mis-values the invoice. Load the note's student/currency and fail
      // closed BEFORE consuming any credit. Treat a null currency as USD on
      // both sides (parity with the helper).
      const creditNote = await tx.credit_notes.findFirst({
        where: { id: creditNoteId, tenant_id: tenantId },
        select: { student_id: true, currency: true },
      });
      if (creditNote) {
        if (
          creditNote.student_id &&
          creditNote.student_id !== invoice.student_id
        ) {
          throw new BadRequestException(
            'Credit note student does not match the invoice student',
          );
        }
        // Different models, different defaults: credit_notes.currency is
        // `String @default("USD")` (NOT NULL, so the fallback never fires) and
        // invoices.currency is `String? @default("KES")`. Coalescing both to one
        // constant would make a legacy null-currency (KES) invoice compare equal
        // to a USD credit note, or unequal to a KES one.
        if (
          (creditNote.currency || PLATFORM_DEFAULT_CURRENCY) !==
          (invoice.currency || DEFAULT_CURRENCY)
        ) {
          throw new BadRequestException(
            'Credit note currency does not match the invoice currency',
          );
        }
      }
      // Do not apply a credit note to a written-off invoice (cancelled/void/
      // refunded) — crediting it would flip status back to paid/partial
      // (resurrection). Fail closed BEFORE consuming the credit note.
      if (
        invoice.status &&
        TERMINAL_CREDIT_STATUSES.includes(String(invoice.status).toLowerCase())
      ) {
        throw new BadRequestException(
          `Invoice ${invoiceId} is ${invoice.status} and cannot receive a credit note`,
        );
      }

      // Atomic conditional decrement: only succeeds if the note is active and
      // still has >= amt remaining. Two concurrent applications cannot both
      // pass (the second sees the already-decremented balance) — closes the
      // read-check-write TOCTOU double-spend.
      const dec = await tx.credit_notes.updateMany({
        where: {
          id: creditNoteId,
          tenant_id: tenantId,
          status: 'active',
          remaining_balance: { gte: amt },
        },
        data: { remaining_balance: { decrement: amt }, updated_at: new Date() },
      });
      if (dec.count === 0) {
        const existing = await tx.credit_notes.findFirst({
          where: { id: creditNoteId, tenant_id: tenantId },
          select: { remaining_balance: true, status: true },
        });
        if (!existing || existing.status !== 'active') {
          throw new NotFoundException(`Credit note ${creditNoteId} not found`);
        }
        throw new NotFoundException(
          `Insufficient credit note balance: requested ${amt.toFixed(2)}, available ${new Prisma.Decimal(existing.remaining_balance ?? 0).toFixed(2)}`,
        );
      }

      const after = await tx.credit_notes.findFirst({
        where: { id: creditNoteId, tenant_id: tenantId },
        select: { remaining_balance: true },
      });
      const newBalance = new Prisma.Decimal(
        after?.remaining_balance ?? 0,
      ).toDecimalPlaces(2);
      if (newBalance.lessThanOrEqualTo(0)) {
        await tx.credit_notes.updateMany({
          where: { id: creditNoteId, tenant_id: tenantId },
          data: { status: 'used', updated_at: new Date() },
        });
      }

      await tx.credit_note_applications.create({
        data: {
          // R9-13 sibling: credit_note_applications also carries a tenant_id
          // column + index for scoping — stamp it instead of leaving it NULL.
          tenant_id: tenantId,
          credit_note_id: creditNoteId,
          invoice_id: invoiceId,
          amount_applied: amt,
        },
        // created_at is desired-schema-only until the pending migration is
        // applied. Avoid Prisma's implicit all-scalar RETURNING projection.
        select: { id: true },
      });

      // Land the credit on the invoice or roll the WHOLE tx back. The old
      // `if (count > 0)` skip let a 0-row landing (concurrent cancel/delete)
      // COMMIT the note decrement + application row while the invoice was
      // never credited — the money silently evaporated. creditInvoiceOrFail
      // throws on 0 rows so the decrement above is undone with it.
      await creditInvoiceOrFail(tx, tenantId, invoiceId, amt);

      return {
        success: true,
        newBalance: newBalance.toFixed(2),
        creditNoteStatus: newBalance.lessThanOrEqualTo(0) ? 'used' : 'active',
      };
    });
  }
}
