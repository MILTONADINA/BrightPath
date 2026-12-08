import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { createManualPayment } from './manual-payment-create.helper';
import { normalizePaymentDateFieldForWrite } from './payment-date-guard';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { studentOrganizationWhere } from './finance-organization-scope.helper';
import { reconcilePaymentWrite } from './payment-reconcile-write.helper';
import { financeForbidden } from './finance-refusal';

@Injectable()
export class PaymentsWriteService {
  constructor(private prisma: PrismaService) {}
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
      throw financeForbidden('User does not have a tenant assigned');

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
      userId,
      {
        ...data,
        organization_id: student.organization_id,
      },
      actorScope,
    );
    // The CREATE audit row is written inside createManualPayment's transaction.
    return outcome.payment;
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
      throw financeForbidden('User does not have a tenant assigned');
    const tenantId = user.tenant_id;

    const outcome = await this.prisma.$transaction((tx) =>
      reconcilePaymentWrite(this.prisma, tx, {
        tenantId,
        paymentId,
        receiptNumber,
        userId,
        actorScope,
      }),
    );

    // The reconcile audit row is written inside reconcilePaymentWrite's
    // transaction, so a rolled-back reconcile leaves no audit row and a
    // committed one always has it.
    if ('reconciled' in outcome && outcome.reconciled) {
      return { success: true };
    }

    return outcome;
  }
}
