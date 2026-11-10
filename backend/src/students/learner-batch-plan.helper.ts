import { DomainException } from '../common/errors/domain.exception';
import type { ChildConsentPolicy } from './child-consent-policy.types';
import type { ChildConsentPolicyService } from './child-consent-policy.service';
import type { CreateStudentDto } from './dto/create-student.dto';
import type { LearnerOnboardingRowDto } from './dto/learner-batch.dto';
import { normalizeAdmissionNumber } from './student-admission-number.helper';
import {
  learnerOnboardingPayloadDigest,
  type LearnerBatchRowError,
} from './learner-batch-row-check.helper';
import type {
  LearnerOnboardingOutcome,
  PreparedLearnerRow,
} from './learner-batch-write.helper';

/**
 * Learners committed per Serializable transaction. Each learner costs several
 * queries (student, intent, quota, audit), so a chunk stays well inside the
 * interactive-transaction timeout. A stopped batch resumes from the last
 * committed chunk: committed learners are `already_recorded` on restart.
 */
export const LEARNER_ONBOARDING_CHUNK_SIZE = 10;

export interface LearnerOnboardingBatchResult {
  created: number;
  already_recorded: number;
  refused: number;
  learners: LearnerOnboardingOutcome[];
}

export function chunkLearnerRows<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

/** Minimum consent gate: a minor needs guardian data when the tenant policy requires it. */
export function checkLearnerConsent(
  rows: LearnerOnboardingRowDto[],
  policy: ChildConsentPolicy,
  consentPolicy: ChildConsentPolicyService,
): LearnerBatchRowError[] {
  const errors: LearnerBatchRowError[] = [];
  rows.forEach((row, index) => {
    try {
      consentPolicy.enforceAtCreation(toConsentInput(row), policy);
    } catch (error) {
      if (!(error instanceof DomainException)) throw error;
      errors.push({ row: index, field: 'guardian', message: error.message });
    }
  });
  return errors;
}

/** The consent gate reads only date_of_birth and guardian fields; a batch has no guardian. */
function toConsentInput(row: LearnerOnboardingRowDto): CreateStudentDto {
  return {
    first_name: row.first_name,
    last_name: row.last_name,
    admission_number: row.admission_number,
    date_of_birth: row.date_of_birth,
    gender: row.gender,
    enrollment_date: '',
  };
}

export function prepareLearnerRows(
  rows: LearnerOnboardingRowDto[],
  dates: Map<number, { dateOfBirth: Date; enrollmentDate: Date }>,
): PreparedLearnerRow[] {
  return rows.map((row, index) => {
    const calendar = dates.get(index);
    if (!calendar) {
      throw new Error('Learner batch row was not validated');
    }
    return {
      row: index,
      intentId: row.intent_id.toLowerCase(),
      payloadDigest: learnerOnboardingPayloadDigest(row, row.date_of_birth),
      firstName: row.first_name.trim(),
      lastName: row.last_name.trim(),
      admissionNumber: normalizeAdmissionNumber(row.admission_number),
      gender: row.gender,
      dateOfBirth: calendar.dateOfBirth,
      enrollmentDate: calendar.enrollmentDate,
    };
  });
}

export function summarizeLearnerOnboarding(
  outcomes: LearnerOnboardingOutcome[],
): LearnerOnboardingBatchResult {
  const learners = [...outcomes].sort((a, b) => a.row - b.row);
  let created = 0;
  let alreadyRecorded = 0;
  let refused = 0;
  for (const item of learners) {
    if (item.outcome === 'created') created += 1;
    else if (item.outcome === 'already_recorded') alreadyRecorded += 1;
    else refused += 1;
  }
  return { created, already_recorded: alreadyRecorded, refused, learners };
}
