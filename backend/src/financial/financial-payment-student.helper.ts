import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { assertStudentInTenant } from '../counseling/counseling.helpers';

/**
 * Resolve the NOT-NULL `student_id` FK for a recorded payment (R20-01).
 *
 * When the payment is linked to a tenant-scoped invoice, the student is taken
 * FROM that invoice — a forged body `student_id` is ignored (anti-IDOR: an
 * admin/bursar can't credit another student via a crafted FK). For a standalone
 * (invoice-less) payment the DTO-supplied `student_id` is required and validated
 * to belong to the caller's tenant. Fails closed: a NOT-NULL FK column must
 * never receive an undefined or cross-tenant value.
 */
export async function resolvePaymentStudentId(
  prisma: PrismaService,
  tenantId: string,
  invoice: { student_id: string } | null,
  data: Record<string, unknown>,
): Promise<string> {
  if (invoice) return invoice.student_id;
  const studentId = data.student_id as string | undefined;
  if (!studentId) {
    throw new BadRequestException(
      'student_id is required for a payment without an invoice',
    );
  }
  await assertStudentInTenant(prisma, tenantId, studentId);
  return studentId;
}
