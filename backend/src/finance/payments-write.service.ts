import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { creditRequired } from './required-invoice-credit.helper';
import { assertNoOverCollection } from './payments-invoice-guards';
import { AuditService } from '../audit/audit.service';
import { Prisma } from '@prisma/client';
import { createManualPayment } from './manual-payment-create.helper';
import {
  currentPaymentDateForWrite,
  normalizePaymentDateFieldForWrite,
} from './payment-date-guard';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  invoiceOrganizationWhere,
  paymentOrganizationWhere,
  studentOrganizationWhere,
} from './finance-organization-scope.helper';

@Injectable()
export class PaymentsWriteService {
  constructor(
    private prisma: PrismaService,
    @Inject(forwardRef(() => AuditService)) private auditService: AuditService,
  ) {}
  async create(
    userId: string,
    data: Prisma.paymentsUncheckedCreateInput,
    actorScope?: ActorOrganizationScope,
  ) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id)
      throw new ForbiddenException('User does not have a tenant assigned');

    const tenantId = user.tenant_id;

    // R17-01: student_id is a REQUIRED, client-supplied UUID (CreatePaymentDto).
    // The Prisma DB role bypasses RLS, so the FK alone only proves the student
    // exists in SOME tenant — a FINANCE/ADMIN in tenant A could otherwise stamp
    // a payment with tenant B's student_id, leaking B's PII through the
    // payments→students join on later reads. Assert tenant membership (404 on
    // miss, uniform for missing/foreign) before the write.
    const student = await this.prisma.students.findFirst({
      where: {
        id: data.student_id,
        tenant_id: tenantId,
        deleted_at: null,
        ...studentOrganizationWhere(actorScope),
      },
      select: { id: true, organization_id: true },
    });
    if (!student) throw new NotFoundException('Student not found');
    await normalizePaymentDateFieldForWrite(this.prisma, tenantId, data);

    const payment = await createManualPayment(this.prisma, tenantId, {
      ...data,
      organization_id: student.organization_id,
    });

    this.auditService.log({
      tenantId,
      userId,
      action: 'CREATE',
      resourceType: 'Payment',
      resourceId: payment.id,
      changes: {
        amount: data.amount,
        invoiceId: data.invoice_id,
        method: data.payment_method,
      },
    });

    return payment;
  }
  async reconcile(
    userId: string,
    paymentId: string,
    receiptNumber: string,
    actorScope?: ActorOrganizationScope,
  ) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id)
      throw new ForbiddenException('User does not have a tenant assigned');
    const tenantId = user.tenant_id;

    const outcome = await this.prisma.$transaction(async (tx) => {
      const payment = await tx.payments.findFirst({
        where: {
          id: paymentId,
          tenant_id: tenantId,
          ...paymentOrganizationWhere(actorScope),
          ...(actorScope && !actorScope.tenantWide
            ? { invoices: { is: invoiceOrganizationWhere(actorScope) } }
            : {}),
        },
        include: { invoices: true },
      });
      if (!payment) throw new NotFoundException('Payment not found');
      if (payment.status === 'completed')
        return { success: true, message: 'Payment already reconciled' };
      if (payment.status !== 'pending')
        throw new BadRequestException(
          `Payment with status '${payment.status}' cannot be reconciled`,
        );
      if (!payment.invoices)
        throw new BadRequestException('Payment is not linked to an invoice');

      // R9-08: the line above is a stale-read guard, not a claim. Under
      // Read-Committed (Prisma default) two concurrent reconcile() calls for the
      // same pending payment both read status !== 'completed' and would each call
      // the additive creditInvoice() → double-credit. Claim the pending→completed
      // transition with a status-guarded updateMany (compare-and-set) and only
      // credit on the winning claim — exactly-once, mirroring
      // reconciliation-matching.service.ts:151-155 and refunds-workflow.service.ts.
      const claimed = await tx.payments.updateMany({
        where: {
          id: paymentId,
          tenant_id: tenantId,
          status: 'pending',
          ...paymentOrganizationWhere(actorScope),
        },
        data: {
          payment_reference: receiptNumber,
          status: 'completed',
          // @db.Date: stamp tenant-local date (new Date() UTC-truncates a day early).
          payment_date: await currentPaymentDateForWrite(this.prisma, tenantId),
        },
      });
      if (claimed.count === 0)
        return { success: true, message: 'Payment already reconciled' };

      const newStatus = await creditRequired(
        tx,
        tenantId,
        payment.invoices.id,
        payment.amount,
      );
      // Symmetric with create(): reject an over-collecting reconcile (rolls back).
      if (Number(payment.amount) > 0)
        await assertNoOverCollection(tx, tenantId, payment.invoices.id);

      return { success: true, reconciled: true, newInvoiceStatus: newStatus };
    });

    // Audit AFTER the transaction commits, not inside it: auditService.log writes
    // on a separate connection, so a tx that rolls back after crediting (e.g. a
    // late constraint failure) would otherwise leave a phantom 'reconcile' audit
    // row for money movement that never persisted. Only the committed, actually-
    // reconciled path (reconciled=true) records the audit.
    if ('reconciled' in outcome && outcome.reconciled) {
      this.auditService.log({
        tenantId,
        userId,
        action: 'UPDATE',
        resourceType: 'Payment',
        resourceId: paymentId,
        changes: {
          action: 'reconcile',
          receiptNumber,
          newInvoiceStatus: outcome.newInvoiceStatus,
        },
      });
      return { success: true };
    }

    return outcome;
  }
}
