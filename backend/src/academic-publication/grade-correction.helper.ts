import { Prisma } from '@prisma/client';
import { DomainException, ErrorCode } from '../common/errors';
import type { AcademicActor } from './academic-publication-actor.helper';
import {
  GRADE_VERSION_SOURCES,
  GRADE_VERSION_STATES,
} from './grade-version-states';
import {
  appendVersion,
  assertLatest,
  type GradeVersionRow,
} from './grade-version-store.helper';

type Db = Prisma.TransactionClient;

/** Exact decimal in [0, max] under the scale bound to the published version. */
export function parseCorrectedValue(
  raw: string,
  max: Prisma.Decimal,
): Prisma.Decimal {
  const value = new Prisma.Decimal(raw);
  if (value.isNegative() || value.greaterThan(max)) {
    throw new DomainException(
      ErrorCode.GRADE_VALUE_OUT_OF_RANGE,
      'The score is outside the assessment range',
    );
  }
  return value;
}

/**
 * Append a reasoned correction of the CURRENT published version (FR-010).
 * The published row is never touched: the correction is a new SUBMITTED
 * version linked by `correction_of_version_id`, which then follows the
 * configured review path before it can be published and supersede the
 * earlier publication. A concurrent correction loses on the version key.
 */
export async function appendGradeCorrection(
  tx: Db,
  actor: AcademicActor,
  published: GradeVersionRow,
  input: {
    value: Prisma.Decimal;
    reason: string;
    intentId: string;
    appealId?: string | null;
  },
): Promise<GradeVersionRow> {
  if (published.state !== GRADE_VERSION_STATES.PUBLISHED) {
    throw new DomainException(
      ErrorCode.GRADE_INVALID_TRANSITION,
      'Only a published grade can be corrected',
    );
  }
  await assertLatest(tx, actor, published);
  return appendVersion(
    tx,
    actor,
    { assessmentId: published.assessment_id, learnerId: published.learner_id },
    published,
    {
      state: GRADE_VERSION_STATES.SUBMITTED,
      source: input.appealId
        ? GRADE_VERSION_SOURCES.APPEAL_CORRECTION
        : GRADE_VERSION_SOURCES.CORRECTION,
      value: input.value,
      reason: input.reason,
      correctionOfVersionId: published.id,
      appealId: input.appealId ?? null,
      intentId: input.intentId,
    },
  );
}
