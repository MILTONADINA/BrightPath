import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { gradeStaffSchoolWhere } from './grades-read-authorization.helper';
import { transcriptRequestSchoolWhere } from './transcript-request-scope.helper';

/**
 * ADR-006 staff scope for a transcript request's student: the student must be enrolled
 * in one of the caller's schools. Anything else is the same 404 as a missing request, so a
 * sibling school or another tenant learns nothing.
 */
export async function assertRequestStudentInScope(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  studentId: string,
): Promise<void> {
  const scope = await gradeStaffSchoolWhere(prisma, tenantId, userId);
  const enrolled = await prisma.student_program_enrollments.findFirst({
    where: {
      tenant_id: tenantId,
      student_id: studentId,
      students: scope.students,
    },
    select: { id: true },
  });
  if (!enrolled) throw new NotFoundException('Transcript request not found');
}

/**
 * The issue route's authorization of a request (ADR-006): the request in one of
 * the caller's schools and its student enrolled in the caller's scope. A first
 * write and an intent replay both pass it, so a caller outside the school gets
 * the same 404 whether or not the intent exists.
 */
export async function findIssuableRequest(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  requestId: string,
) {
  const request = await prisma.transcript_requests.findFirst({
    where: {
      id: requestId,
      ...(await transcriptRequestSchoolWhere(prisma, tenantId, userId)),
    },
  });
  if (!request) throw new NotFoundException('Transcript request not found');
  await assertRequestStudentInScope(
    prisma,
    tenantId,
    userId,
    request.student_id,
  );
  return request;
}

/** The issuance in this tenant, or the same 404 as an issuance that does not exist. */
export async function findTenantIssuance(
  prisma: PrismaService,
  tenantId: string,
  issuanceId: string,
) {
  const issuance = await prisma.transcript_issuances.findFirst({
    where: { id: issuanceId, tenant_id: tenantId },
  });
  if (!issuance) throw new NotFoundException('Transcript issuance not found');
  return issuance;
}

/** Scope check for the request an issuance belongs to (ADR-006 school predicate). */
export async function assertIssuanceInScope(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  requestId: string,
): Promise<void> {
  const request = await prisma.transcript_requests.findFirst({
    where: { id: requestId, tenant_id: tenantId },
    select: { student_id: true },
  });
  if (!request) throw new NotFoundException('Transcript request not found');
  await assertRequestStudentInScope(
    prisma,
    tenantId,
    userId,
    request.student_id,
  );
}
