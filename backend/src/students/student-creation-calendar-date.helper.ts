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

/**
 * INV-TIME-001: a date of birth may not be later than the tenant's local day.
 * Shared by create and PATCH so both paths enforce the same rule.
 */
function assertDateOfBirthNotFuture(dateOfBirth: Date, tenantDay: string) {
  if (dateOfBirth.toISOString().slice(0, 10) > tenantDay) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'date_of_birth cannot be in the future',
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
  assertDateOfBirthNotFuture(dateOfBirth, tenantDay);
  return { dateOfBirth, enrollmentDate };
}

/** A PATCH date of birth: the same calendar-day and not-in-future rule as create. */
export async function resolveStudentDateOfBirth(
  prisma: PrismaService,
  tenantId: string,
  value: string,
): Promise<Date> {
  const dateOfBirth = await requiredCalendarDate(
    prisma,
    tenantId,
    value,
    'date_of_birth',
  );
  const tenantDay = await resolveTenantLocalDate(prisma, tenantId);
  assertDateOfBirthNotFuture(dateOfBirth, tenantDay);
  return dateOfBirth;
}
