import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { validateParentChildAccess } from '../common/guards/parent-child.guard';
import { assertExeatDateRange } from './boarding-range-validation';

export async function createExeatRequest(
  prisma: PrismaService,
  data: Prisma.exeat_requestsUncheckedCreateInput,
  callerSub?: string,
  callerRoles?: string[],
) {
  assertExeatDateRange(data.leave_start, data.leave_end);
  // Tenant guard: this route is PARENT/TEACHER-callable and Prisma bypasses
  // RLS, so a tenant-A caller could submit a tenant-B student_id — the row
  // would be stamped tenant_id=A (from the JWT, set by the controller) yet
  // reference a foreign student, later leaking tenant-B PII through
  // findExeatRequests's include:{ students:true }. Confirm the referenced
  // student belongs to the caller's tenant (404 on miss) before the create,
  // mirroring disciplinary-incidents/clinic-visits assertStudentInTenant.
  const student = await prisma.students.findFirst({
    where: {
      id: data.student_id,
      tenant_id: data.tenant_id,
      deleted_at: null,
    },
    select: { id: true },
  });
  if (!student) throw new NotFoundException('Student not found');

  // Cross-family child-safety guard: POST /boarding/exeats is the only
  // PARENT-callable boarding write. The tenant check proves the student is
  // in-tenant but NOT that a parent caller is LINKED to them, so a parent
  // could file a leave/release request (with an attacker-chosen pickup
  // person) for any classmate's child. Assert the guardian link for
  // parent-only callers; staff (hierarchy < 80) short-circuit inside the
  // helper — mirrors parents-consents.grantConsent / secondary-university.
  if (callerSub) {
    await validateParentChildAccess(
      prisma,
      callerSub,
      data.student_id,
      callerRoles ?? [],
      data.tenant_id,
    );
  }

  // R78 idempotency: a double-submit would file two identical pending exeats
  // into the warden queue (double-approval risk). Short-circuit to an existing
  // pending request for the same student + leave start.
  const dup = await prisma.exeat_requests.findFirst({
    where: {
      tenant_id: data.tenant_id,
      student_id: data.student_id,
      leave_start: data.leave_start,
      status: 'pending',
    },
  });
  if (dup) return dup;
  return prisma.exeat_requests.create({ data });
}
