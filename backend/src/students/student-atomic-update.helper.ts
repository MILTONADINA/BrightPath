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
import {
  enforceDobChangeConsent,
  requireDobChangeReason,
  type DobChangeEvidence,
} from './student-dob-change-consent.helper';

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
  const {
    date_of_birth_change_reason: dobReason,
    parental_consent_id: dobConsentId,
    ...columns
  } = data;
  const writeData: Prisma.studentsUpdateManyMutationInput = {
    ...columns,
    ...(typeof columns.admission_number === 'string' && {
      admission_number: normalizeAdmissionNumber(columns.admission_number),
    }),
    // INV-TIME-001: the same not-in-future rule create applies.
    ...(columns.date_of_birth !== undefined && {
      date_of_birth: await resolveStudentDateOfBirth(
        prisma,
        tenantId,
        columns.date_of_birth,
      ),
    }),
    updated_at: new Date(),
  };
  // INV-TRUTH-036: the write and its audit row commit or roll back together.
  return prisma.$transaction(async (tx) => {
    let dobChange: DobChangeEvidence | undefined;
    if (writeData.date_of_birth !== undefined) {
      // students-8: a date-of-birth change follows the tenant's child-consent
      // policy as collection does, and is audited with its reason.
      const current = await tx.students.findFirst({
        where: {
          id,
          tenant_id: tenantId,
          deleted_at: null,
          ...requiredOrganizationRecordScopeWhere(organizationScope),
        },
        select: { date_of_birth: true },
      });
      if (!current) {
        throw new DomainException(
          ErrorCode.STUDENT_NOT_FOUND,
          'Student not found',
          { studentId: id },
        );
      }
      const next = writeData.date_of_birth as Date;
      if (current.date_of_birth?.getTime() === next.getTime()) {
        delete writeData.date_of_birth;
      } else {
        dobChange = await enforceDobChangeConsent(prisma, tx, {
          tenantId,
          studentId: id,
          newDateOfBirth: next.toISOString().slice(0, 10),
          reason: requireDobChangeReason(dobReason),
          parentalConsentId: dobConsentId,
        });
      }
    }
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
        fields: (Object.keys(columns) as (keyof typeof columns)[]).filter(
          (key) => writeData[key] !== undefined,
        ),
        ...(dobChange && {
          date_of_birth_change: {
            reason: dobChange.reason,
            parental_consent_id: dobChange.parentalConsentId,
            consent_basis: dobChange.consentBasis,
          },
        }),
      },
    });
    return updated;
  });
}
