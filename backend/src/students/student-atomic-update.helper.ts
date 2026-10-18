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
  if (!profile?.tenant_id) {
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
    updated_at: new Date(),
  };
  const [updated] = await prisma.students.updateManyAndReturn({
    where: {
      id,
      tenant_id: profile.tenant_id,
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
  return updated;
}
