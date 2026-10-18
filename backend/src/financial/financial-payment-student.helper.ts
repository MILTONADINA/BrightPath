import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { assertScopeCoversOrganization } from '../common/organization-scope.helper';

type InvoiceStudentContext = {
  student_id: string;
  organization_id?: string | null;
  students?: { organization_id: string } | null;
};

export interface PaymentStudentContext {
  studentId: string;
  organizationId: string | null;
}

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
  invoice: InvoiceStudentContext | null,
  data: { student_id?: unknown },
): Promise<string> {
  return (await resolvePaymentStudentContext(prisma, tenantId, invoice, data))
    .studentId;
}

/** Derive both immutable student and school provenance for the payment row. */
export async function resolvePaymentStudentContext(
  prisma: PrismaService,
  tenantId: string,
  invoice: InvoiceStudentContext | null,
  data: { student_id?: unknown },
  scope?: ActorOrganizationScope,
): Promise<PaymentStudentContext> {
  if (invoice) {
    const studentId = invoice.student_id ?? (data.student_id as string);
    let organizationId =
      invoice.organization_id ?? invoice.students?.organization_id ?? null;
    if (!organizationId && studentId) {
      const student = await prisma.students.findFirst({
        where: { id: studentId, tenant_id: tenantId, deleted_at: null },
        select: { id: true, organization_id: true },
      });
      organizationId = student?.organization_id ?? null;
    }
    if (!organizationId) {
      // Undefined scope is retained only for non-HTTP legacy callers. Every
      // guarded HTTP controller supplies RolesGuard's canonical scope.
      if (!scope) return { studentId, organizationId: null };
      throw new BadRequestException(
        'Invoice organization authority cannot be established',
      );
    }
    if (scope) {
      assertScopeCoversOrganization(
        scope,
        organizationId,
        "the invoice's school",
      );
    }
    return { studentId, organizationId };
  }
  const studentId = data.student_id as string | undefined;
  if (!studentId) {
    throw new BadRequestException(
      'student_id is required for a payment without an invoice',
    );
  }
  const student = await prisma.students.findFirst({
    where: { id: studentId, tenant_id: tenantId, deleted_at: null },
    select: { id: true, organization_id: true },
  });
  if (!student) throw new NotFoundException('Student not found');
  if (scope) {
    assertScopeCoversOrganization(
      scope,
      student.organization_id,
      "the student's school",
    );
  }
  return {
    studentId,
    organizationId: student.organization_id ?? null,
  };
}
