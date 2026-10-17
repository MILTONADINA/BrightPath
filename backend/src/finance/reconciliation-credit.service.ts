import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { assertScopedUuidPaginationAnchor } from '../common/scoped-pagination-anchor.helper';
import { applyCreditNoteRedemption } from './credit-note-redemption.helper';
import { creditNoteListGeneration } from './credit-note-list-generation.helper';
import { creditNoteOrganizationWhere } from './finance-organization-scope.helper';
import { creditNoteExpiryContext } from './credit-note-expiry.helper';
import {
  assertSameReportGeneration,
  decodeReportGenerationCursor,
  toGenerationBoundPage,
} from './report-generation-cursor.helper';
import { assertCreditNoteCohortIntegrity } from './credit-note-relation-integrity.helper';

export interface CreditNotePageRequest {
  limit?: number;
  after?: string;
}

const CREDIT_NOTE_SELECT = {
  id: true,
  student_id: true,
  refund_id: true,
  amount: true,
  remaining_balance: true,
  currency: true,
  reason: true,
  status: true,
  expires_at: true,
  created_at: true,
} as const;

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

  async getCreditNotes(
    studentId: string,
    tenantId: string,
    actorScope?: ActorOrganizationScope,
    request: CreditNotePageRequest = {},
  ) {
    const limit = Math.min(Math.max(Number(request.limit) || 25, 1), 100); // justified: bounded pagination count, never money.
    const expiry = await creditNoteExpiryContext(this.prisma, tenantId);
    const where: Prisma.credit_notesWhereInput = {
      student_id: studentId,
      tenant_id: tenantId,
      status: 'active',
      remaining_balance: { gt: 0 },
      deleted_at: null,
      ...expiry.where,
      ...creditNoteOrganizationWhere(actorScope, tenantId),
    };
    const cursor = decodeReportGenerationCursor(request.after);

    return this.prisma.$transaction(
      async (tx) => {
        await assertScopedUuidPaginationAnchor(
          cursor,
          (id) =>
            tx.credit_notes.findFirst({
              where: { ...where, id },
              select: { id: true },
            }),
          'Invalid credit-note pagination cursor',
        );
        await assertCreditNoteCohortIntegrity(tx, {
          tenantId,
          studentId,
          expiryBoundary: expiry.boundary,
          actorScope,
        });
        const generation = await creditNoteListGeneration(
          tx,
          tenantId,
          studentId,
          expiry.boundary,
          actorScope,
        );
        assertSameReportGeneration(cursor, generation);
        const [rows, total] = await Promise.all([
          tx.credit_notes.findMany({
            where,
            select: CREDIT_NOTE_SELECT,
            orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
            take: limit + 1,
            ...(cursor ? { cursor: { id: cursor.id }, skip: 0 } : {}),
          }),
          tx.credit_notes.count({ where }),
        ]);
        const page = toGenerationBoundPage(rows, limit, total, generation);
        return {
          success: true as const,
          data: page.data.map((row) => ({
            ...row,
            amount: new Prisma.Decimal(row.amount).toFixed(2),
            remaining_balance: new Prisma.Decimal(
              row.remaining_balance,
            ).toFixed(2),
            expires_at: row.expires_at
              ? row.expires_at.toISOString().slice(0, 10)
              : null,
            created_at: row.created_at.toISOString(),
          })),
          meta: page.meta,
        };
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
        timeout: 10_000,
      },
    );
  }

  async applyCreditNote(
    creditNoteId: string,
    invoiceId: string,
    amount: Prisma.Decimal.Value,
    tenantId: string,
    options?: {
      clientRequestId?: string;
      actorId?: string;
      actorScope?: ActorOrganizationScope;
    },
  ) {
    return applyCreditNoteRedemption(this.prisma, {
      creditNoteId,
      invoiceId,
      amount,
      tenantId,
      ...options,
    });
  }
}
