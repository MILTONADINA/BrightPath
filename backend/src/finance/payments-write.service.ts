import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { Prisma } from '@prisma/client';
import { createManualPayment } from './manual-payment-create.helper';
import { normalizePaymentDateFieldForWrite } from './payment-date-guard';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { studentOrganizationWhere } from './finance-organization-scope.helper';
import { reconcilePaymentWrite } from './payment-reconcile-write.helper';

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
        ...studentOrganizationWhere(actorScope, tenantId),
      },
      select: { id: true, organization_id: true },
    });
    if (!student) throw new NotFoundException('Student not found');
    await normalizePaymentDateFieldForWrite(this.prisma, tenantId, data);

    const outcome = await createManualPayment(
      this.prisma,
      tenantId,
      {
        ...data,
        organization_id: student.organization_id,
      },
      actorScope,
    );
    const payment = outcome.payment;

    if (outcome.created) {
      await this.auditService.logAwait({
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
    }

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

    const outcome = await this.prisma.$transaction((tx) =>
      reconcilePaymentWrite(this.prisma, tx, {
        tenantId,
        paymentId,
        receiptNumber,
        actorScope,
      }),
    );

    // Audit AFTER the transaction commits, not inside it: auditService.log writes
    // on a separate connection, so a tx that rolls back after crediting (e.g. a
    // late constraint failure) would otherwise leave a phantom 'reconcile' audit
    // row for money movement that never persisted. Only the committed, actually-
    // reconciled path (reconciled=true) records the audit.
    if ('reconciled' in outcome && outcome.reconciled) {
      await this.auditService.logAwait({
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
