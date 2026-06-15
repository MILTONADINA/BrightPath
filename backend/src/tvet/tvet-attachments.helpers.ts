import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { assertStudentInTenant } from '../counseling/counseling.helpers';

/**
 * R8-21 (sibling): assert the parent industry attachment belongs to the
 * caller's tenant before writing a child row (logbook entry) that references
 * it. The DB role bypasses RLS and the attachment_id FK only requires the row
 * to exist in SOME tenant, so without this a tenant-A student/teacher could
 * append a logbook entry onto tenant-B's attachment. Yields a uniform 404 for
 * missing/foreign ids (no cross-tenant existence oracle). Extracted as a free
 * function so the service stays under the backend service line limit.
 */
export async function assertAttachmentInTenant(
  prisma: PrismaService,
  tenantId: string,
  attachmentId: string,
): Promise<void> {
  const found = await prisma.industry_attachments.findFirst({
    where: { id: attachmentId, tenant_id: tenantId },
    select: { id: true },
  });
  if (!found) throw new NotFoundException('Attachment not found');
}

export interface AttachmentCreateInput {
  student_id: string;
  tenant_id: string;
  enrollment_id?: string;
  company_name: string;
  company_address?: string;
  supervisor_name?: string;
  supervisor_phone?: string;
  supervisor_email?: string;
  start_date: string;
  end_date: string;
  status?: string;
}

/**
 * R51-01: industry_attachments.enrollment_id is a REQUIRED NOT-NULL FK that the
 * portal "Create Attachment" form never supplies, and the wire's supervisor_
 * phone/email map to the company_contact_* columns (there are NO
 * supervisor_phone/supervisor_email/supervisor_id/notes columns). The old raw
 * `{...dto}` spread therefore 500'd on every call (missing enrollment_id +
 * unknown args). This validates the student + enrollment FKs in the caller's
 * tenant (deriving the student's most-recent program enrollment when none is
 * supplied — 404 if the student has none) and maps the wire fields to the real
 * columns. Extracted so the service stays under the line limit.
 */
export async function resolveAttachmentCreateData(
  prisma: PrismaService,
  input: AttachmentCreateInput,
): Promise<Prisma.industry_attachmentsUncheckedCreateInput> {
  await assertStudentInTenant(prisma, input.tenant_id, input.student_id);
  const enrollment = input.enrollment_id
    ? await prisma.student_program_enrollments.findFirst({
        where: {
          id: input.enrollment_id,
          tenant_id: input.tenant_id,
          student_id: input.student_id,
        },
        select: { id: true },
      })
    : await prisma.student_program_enrollments.findFirst({
        where: { student_id: input.student_id, tenant_id: input.tenant_id },
        orderBy: { created_at: 'desc' },
        select: { id: true },
      });
  if (!enrollment) {
    throw new NotFoundException('No program enrollment found for this student');
  }
  return {
    tenant_id: input.tenant_id,
    student_id: input.student_id,
    enrollment_id: enrollment.id,
    company_name: input.company_name,
    company_address: input.company_address ?? null,
    supervisor_name: input.supervisor_name ?? null,
    company_contact_phone: input.supervisor_phone ?? null,
    company_contact_email: input.supervisor_email ?? null,
    start_date: new Date(input.start_date),
    end_date: new Date(input.end_date),
    ...(input.status ? { status: input.status } : {}),
  };
}
