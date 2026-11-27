import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import {
  type ActorOrganizationScope,
  requiredOrganizationRecordScopeWhere,
} from '../common/organization-scope.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { UpdateStudentDto } from './dto/update-student.dto';
import { normalizeAdmissionNumber } from './student-admission-number.helper';
import { resolveStudentDateOfBirth } from './student-creation-calendar-date.helper';
import { auditStudentRecordMutation } from './student-official-record-audit.helper';

export const NO_STUDENT_ORGANIZATION_SCOPE: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [],
};

/** Atomically update one still-live student inside the caller's school scope. */
export async function updateActiveStudentAtomically(
  prisma: PrismaService,
  id: string,
  data: UpdateStudentDto,
  userId: string,
  organizationScope: ActorOrganizationScope,
) {
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  const tenantId = profile?.tenant_id;
  if (!tenantId) {
    throw new DomainException(
      ErrorCode.TENANT_NOT_FOUND,
      'User tenant not found',
    );
  }
  const writeData: Prisma.studentsUpdateManyMutationInput = {
    ...data,
    ...(typeof data.admission_number === 'string' && {
      admission_number: normalizeAdmissionNumber(data.admission_number),
    }),
    // INV-TIME-001: the same not-in-future rule create applies.
    ...(data.date_of_birth !== undefined && {
      date_of_birth: await resolveStudentDateOfBirth(
        prisma,
        tenantId,
        data.date_of_birth,
      ),
    }),
    updated_at: new Date(),
  };
  // INV-TRUTH-036: the write and its audit row commit or roll back together.
  return prisma.$transaction(async (tx) => {
    const [updated] = await tx.students.updateManyAndReturn({
      where: {
        id,
        tenant_id: tenantId,
        deleted_at: null,
        ...requiredOrganizationRecordScopeWhere(organizationScope),
      },
      data: writeData,
    });
    if (!updated) {
      throw new DomainException(
        ErrorCode.STUDENT_NOT_FOUND,
        'Student not found',
        { studentId: id },
      );
    }
    await auditStudentRecordMutation(tx, {
      tenantId,
      actorUserId: userId,
      studentId: id,
      schoolId: updated.organization_id,
      action: 'UPDATE',
      // Field names only: the audit trail does not copy the personal values.
      changes: {
        fields: (Object.keys(data) as (keyof UpdateStudentDto)[]).filter(
          (key) => data[key] !== undefined,
        ),
      },
    });
    return updated;
  });
}
