import { ConflictException } from '@nestjs/common';

/**
 * The effect-defining inputs of one assessment create (INV-CONC-008). Status is
 * excluded: it evolves through the workflow after the create, so an identical
 * retry after an approval is still a replay. A create
 * that matches an existing natural key may be acknowledged as a replay only
 * when every one of these equals the stored row; otherwise it is a conflict,
 * never the prior effect.
 */
export interface AssessmentReplayInput {
  type: string;
  weight: number | null | undefined;
  max_marks: number;
  passing_marks: number | null | undefined;
  due_date: Date | null;
  date: Date | null;
  description: string | null | undefined;
  course_id: string | null | undefined;
}

/** Stored-row shape the replay comparison reads (Prisma decimals are objects). */
export type AssessmentReplayRow = {
  [K in keyof AssessmentReplayInput]: unknown;
};

const REPLAY_FIELDS = [
  'type',
  'weight',
  'max_marks',
  'passing_marks',
  'due_date',
  'date',
  'description',
  'course_id',
] as const satisfies readonly (keyof AssessmentReplayInput)[];

/** Canonical comparable form: null for absent, epoch ms for dates, number for decimals. */
function comparable(value: unknown): string | number | null {
  if (value === undefined || value === null) return null;
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'object') return Number(value);
  return value as string | number;
}

/**
 * Throw a typed conflict unless the stored row carries exactly the requested
 * effect-defining inputs. Identical double-submits pass through unchanged.
 */
export function assertReplayMatchesPriorAssessment(
  prior: AssessmentReplayRow,
  requested: AssessmentReplayInput,
): void {
  const differs = REPLAY_FIELDS.some(
    (field) => comparable(prior[field]) !== comparable(requested[field]),
  );
  if (differs) {
    throw new ConflictException(
      'An assessment with this name, subject, class and term already exists with different details',
    );
  }
}
