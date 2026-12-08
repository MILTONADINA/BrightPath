import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { validateParentChildAccess } from '../common/guards/parent-child.guard';
import {
  resolveChargeContext,
  isValidMpesaCharge,
} from '../finance/finance-gateway-invoice.helper';
import { Prisma } from '@prisma/client';
import { resolvePaymentAuthorizedRoles } from '../finance/payments-roles.util';
import { financeForbidden } from '../finance/finance-refusal';

export interface ValidatedMpesaCharge {
  /** Student id derived from the tenant-scoped invoice (never the client body). */
  studentId: string;
  /** Organization derived from that same invoice for the pending ledger row. */
  organizationId: string | null;
  /** Outstanding balance the charge is anchored to. */
  balance: Prisma.Decimal;
}

/**
 * Validate a student-fee M-Pesa STK push BEFORE it is fired at Daraja, mirroring
 * the hardened finance/ gateway initiators (finance-momo.service.ts):
 *
 *  1. invoice_id is required — there is nothing to anchor an amount to without it.
 *  2. The invoice must belong to the caller's tenant (Prisma bypasses RLS, so a
 *     bare FK would otherwise let a caller target ANY tenant's invoice). 404 on miss.
 *  3. The client-supplied amount must be positive and not exceed the invoice's
 *     outstanding balance — never trust a client amount (blocks overpayment that
 *     drives invoices.amount_paid above total, and zero/negative amounts). 400 on bad.
 *  4. A parent/student caller must be linked to the invoice's student (the derived
 *     student_id, NOT a client-supplied one) — blocks a parent paying against
 *     another family's child. Only staff roles effective in the invoice's school
 *     and authorized by this route may bypass that family check. 403 on miss.
 *
 * Returns the student_id derived from the validated invoice so the persisted
 * payments row is anchored to real, tenant-owned data.
 */
export async function validateMpesaCharge(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  userRoles: string[],
  invoiceId: string | undefined,
  amount: Prisma.Decimal.Value,
): Promise<ValidatedMpesaCharge> {
  if (!invoiceId) {
    throw new BadRequestException('invoice_id is required for M-Pesa payments');
  }

  const ctx = await resolveChargeContext(prisma, tenantId, invoiceId);
  if (!ctx) {
    // Tenant-scoped miss — do not reveal whether the invoice exists elsewhere.
    throw new NotFoundException('Invoice not found');
  }

  // Re-resolve the live role/school pairs: a route-authorized bursar at school A
  // has no staff authority over an invoice at school B (ADR-006).
  const roles = await resolvePaymentAuthorizedRoles(
    prisma,
    userId,
    tenantId,
    userRoles,
    ctx.organizationId,
  );
  if (roles.length === 0) {
    throw financeForbidden('Payment authorization context is missing');
  }

  await validateParentChildAccess(
    prisma,
    userId,
    ctx.studentId,
    roles,
    tenantId,
  );

  if (ctx.currency !== 'kes') {
    throw new BadRequestException('M-Pesa only supports KES invoices');
  }

  if (!isValidMpesaCharge(amount, ctx)) {
    throw new BadRequestException(
      'Payment amount must be positive and not exceed the invoice balance',
    );
  }

  return {
    studentId: ctx.studentId,
    organizationId: ctx.organizationId,
    balance: ctx.balance,
  };
}
