import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { validateParentChildAccess } from '../common/guards/parent-child.guard';
import { assertExeatDateRange } from './boarding-range-validation';
import { lockLiveBoardingStudent } from './boarding-student-lock.helper';
import { computeLeaveCustodyFingerprint } from './boarding-custody-fingerprint.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  boardingStudentWhere,
  TENANT_WIDE_BOARDING_SCOPE,
} from './boarding-organization-scope.helper';

export async function createExeatRequest(
  prisma: PrismaService,
  data: Prisma.exeat_requestsUncheckedCreateInput,
  callerSub?: string,
  callerRoles?: string[],
  scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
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
      ...boardingStudentWhere(data.tenant_id, scope),
    },
    select: { id: true },
  });
  if (!student) throw new NotFoundException('Student not found');

  // Cross-family child-safety guard: POST /boarding/leave-requests is the only
  // PARENT-callable boarding write. The tenant check proves the student is
  // in-tenant but NOT that a parent caller is LINKED to them, so a parent
  // could file a leave/release request (with an attacker-chosen pickup
  // person) for any classmate's child. The relationship check is deliberately
  // inside the same transaction as the shared student row lock below. A
  // guardian unlink therefore linearizes against exeat creation: whichever
  // mutation acquires the student lock first determines the authoritative
  // relationship state.
  if (callerSub) {
    if (!callerRoles?.length) {
      throw new ForbiddenException('Exeat authorization context is missing');
    }
  }

  // R78 idempotency: a double-submit would file two identical pending exeats
  // into the warden queue (double-approval risk). exeat_requests has no unique
  // key on the pending request's natural key, so a bare findFirst→create lets
  // two concurrent retries both miss and insert. Serialize that key inside one
  // transaction: the waiter re-checks after the first commit and returns it.
  const leaveStart = new Date(data.leave_start).toISOString();
  const lockKey = `exeat:${data.tenant_id}:${data.student_id}:${leaveStart}`;
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw(
      Prisma.sql`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`,
    );
    await lockLiveBoardingStudent(tx, data.student_id, data.tenant_id);
    const scopedStudent = await tx.students.findFirst({
      where: {
        id: data.student_id,
        ...boardingStudentWhere(data.tenant_id, scope),
      },
      select: { id: true },
    });
    if (!scopedStudent) throw new NotFoundException('Student not found');
    if (callerSub) {
      await validateParentChildAccess(
        tx,
        callerSub,
        data.student_id,
        callerRoles ?? [],
        data.tenant_id,
      );
    }
    const dup = await tx.exeat_requests.findFirst({
      where: {
        tenant_id: data.tenant_id,
        student_id: data.student_id,
        leave_start: data.leave_start,
        status: 'pending',
        students: boardingStudentWhere(data.tenant_id, scope),
      },
    });
    if (dup) return dup;
    // The request is judged against the custody facts current at filing; the
    // approver's decision is refused if they have changed since (US-06.5).
    const custodyFingerprint = await computeLeaveCustodyFingerprint(
      tx,
      data.tenant_id,
      data.student_id,
      scope,
    );
    return tx.exeat_requests.create({
      data: { ...data, custody_fingerprint: custodyFingerprint },
    });
  });
}
