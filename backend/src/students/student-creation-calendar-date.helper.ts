import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  resolveTenantCalendarDateInput,
  resolveTenantLocalDate,
} from '../common/tenant-timezone.util';

async function requiredCalendarDate(
  prisma: PrismaService,
  tenantId: string,
  value: string | undefined | null,
  field: string,
): Promise<Date> {
  if (value === undefined || value === null || value.trim() === '') {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_REQUIRED,
      `${field} is required`,
    );
  }
  try {
    return await resolveTenantCalendarDateInput(prisma, tenantId, value);
  } catch {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      `${field} is not a valid date`,
    );
  }
}

/** Normalize student @db.Date inputs and enforce DOB against the tenant day. */
export async function resolveStudentCreationCalendarDates(
  prisma: PrismaService,
  tenantId: string,
  input: { dateOfBirth?: string | null; enrollmentDate?: string | null },
) {
  const [dateOfBirth, enrollmentDate, tenantDay] = await Promise.all([
    requiredCalendarDate(prisma, tenantId, input.dateOfBirth, 'date_of_birth'),
    requiredCalendarDate(
      prisma,
      tenantId,
      input.enrollmentDate,
      'enrollment_date',
    ),
    resolveTenantLocalDate(prisma, tenantId),
  ]);
  if (dateOfBirth.toISOString().slice(0, 10) > tenantDay) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'date_of_birth cannot be in the future',
    );
  }
  return { dateOfBirth, enrollmentDate };
}
