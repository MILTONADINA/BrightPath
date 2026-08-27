import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { resolvePaymentAuthorizedRoles } from './payments-roles.util';
import { resolveAccessibleStudentIds } from './payments-scope.util';
import { Prisma } from '@prisma/client';
import { readFinanceCohortSnapshot } from './finance-relation-integrity-preflight.helper';

/** Resolve one payment only inside the caller's route, role-row and family scope. */
export async function authorizePayerPayment(
  prisma: PrismaService,
  userId: string,
  tenantId: string,
  paymentId: string,
  authorizedRoles: string[],
) {
  const missing = () => new NotFoundException('Payment not found');
  const payment = await readFinanceCohortSnapshot(
    prisma,
    {
      tenantId,
      context: 'Payer payment lookup',
      paymentFilter: Prisma.sql`AND integrity_base_payment.id = ${paymentId}::uuid`,
    },
    (tx) =>
      tx.payments.findFirst({
        where: { id: paymentId, tenant_id: tenantId, deleted_at: null },
        select: {
          id: true,
          status: true,
          receipt_number: true,
          amount: true,
          currency: true,
          payment_method: true,
          payment_reference: true,
          payment_date: true,
          created_at: true,
          metadata: true,
          student_id: true,
          organization_id: true,
          invoices: { select: { organization_id: true } },
        },
      }),
  );
  if (!payment) throw missing();
  const organizationId =
    payment.organization_id ?? payment.invoices?.organization_id ?? null;
  const roles = await resolvePaymentAuthorizedRoles(
    prisma,
    userId,
    tenantId,
    authorizedRoles,
    organizationId,
  );
  if (roles.length === 0) throw missing();
  const accessible = await resolveAccessibleStudentIds(
    prisma,
    userId,
    tenantId,
    roles,
  );
  if (accessible !== null && !accessible.includes(payment.student_id)) {
    throw missing();
  }
  const {
    student_id: studentId,
    organization_id: _organization,
    invoices: _invoice,
    ...view
  } = payment;
  return { studentId, view };
}
