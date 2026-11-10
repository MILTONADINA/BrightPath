import { createHash } from 'crypto';
import { BadRequestException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { normalizeAdmissionNumber } from './student-admission-number.helper';
import { resolveStudentCreationCalendarDates } from './student-creation-calendar-date.helper';
import { DomainException } from '../common/errors/domain.exception';
import type { LearnerOnboardingRowDto } from './dto/learner-batch.dto';

/** One rejected learner row. `row` is the zero-based index in the request. */
export interface LearnerBatchRowError {
  row: number;
  field: string;
  message: string;
}

/**
 * Validation failure: a batch with any invalid row writes nothing. Every row is
 * checked first and all failures are returned together, so the caller can fix
 * the whole batch in one pass.
 */
export function rejectLearnerBatch(errors: LearnerBatchRowError[]): never {
  throw new BadRequestException({
    message: 'Learner batch rejected: no learners were created',
    errors,
  });
}

/** Intent ids and admission numbers repeated inside the request (later occurrence fails). */
export function checkLearnerBatchWithinBatch(
  rows: LearnerOnboardingRowDto[],
): LearnerBatchRowError[] {
  const seenIntents = new Set<string>();
  const seenAdmissions = new Set<string>();
  const errors: LearnerBatchRowError[] = [];
  rows.forEach((row, index) => {
    const intent = row.intent_id.toLowerCase();
    if (seenIntents.has(intent)) {
      errors.push({
        row: index,
        field: 'intent_id',
        message: 'intent_id is repeated in this batch',
      });
    }
    seenIntents.add(intent);
    const admission = normalizeAdmissionNumber(row.admission_number);
    if (seenAdmissions.has(admission)) {
      errors.push({
        row: index,
        field: 'admission_number',
        message: 'Admission number is repeated in this batch',
      });
    }
    seenAdmissions.add(admission);
  });
  return errors;
}

/**
 * Stable digest of the learner fields an intent commits to. A replayed intent
 * is "already recorded" only when its digest matches the stored one; otherwise
 * the same intent id carries different data and the item is refused.
 */
export function learnerOnboardingPayloadDigest(
  row: LearnerOnboardingRowDto,
  dateOfBirth: string,
): string {
  const canonical = JSON.stringify([
    row.first_name.trim(),
    row.last_name.trim(),
    normalizeAdmissionNumber(row.admission_number),
    dateOfBirth,
    row.gender,
  ]);
  return createHash('sha256').update(canonical).digest('hex');
}

/**
 * Date of birth and enrolment date through the same rule as single create
 * (valid calendar date, not after the tenant's local day). Returns the
 * normalised dates per row, or the row errors.
 */
export async function resolveLearnerBatchDates(
  prisma: PrismaService,
  tenantId: string,
  rows: LearnerOnboardingRowDto[],
  enrollmentDay: string,
): Promise<{
  dates: Map<number, { dateOfBirth: Date; enrollmentDate: Date }>;
  errors: LearnerBatchRowError[];
}> {
  const dates = new Map<number, { dateOfBirth: Date; enrollmentDate: Date }>();
  const errors: LearnerBatchRowError[] = [];
  for (const [index, row] of rows.entries()) {
    try {
      const resolved = await resolveStudentCreationCalendarDates(
        prisma,
        tenantId,
        {
          dateOfBirth: row.date_of_birth,
          enrollmentDate: enrollmentDay,
        },
      );
      dates.set(index, {
        dateOfBirth: resolved.dateOfBirth,
        enrollmentDate: resolved.enrollmentDate,
      });
    } catch (error) {
      errors.push({
        row: index,
        field: 'date_of_birth',
        message:
          error instanceof DomainException
            ? error.message
            : 'date_of_birth is not a valid date',
      });
    }
  }
  return { dates, errors };
}
