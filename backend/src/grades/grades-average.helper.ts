import { UnprocessableEntityException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

type DecimalInput = Prisma.Decimal | number | string | null | undefined;

interface GradeForAverage {
  marks_obtained: DecimalInput;
  max_marks: number;
  assessment_id?: string | null;
}

const decimal = (value: DecimalInput): Prisma.Decimal =>
  new Prisma.Decimal(value == null ? 0 : String(value));

export interface WeightedAverageResult {
  average: number;
  exactAverage: number;
  totalWeight: number;
}

export interface AssessmentWithoutWeight {
  assessment_id: string | null;
  name: string | null;
}

/**
 * grades-3 (INV-TRUTH-040): the typed refusal for a computation in which some
 * assessments carry a weight and some do not. A null weight is an unknown fact,
 * never a silent 1.
 */
export class AssessmentWeightsIncompleteException extends UnprocessableEntityException {
  constructor(missing: AssessmentWithoutWeight[]) {
    super({
      code: 'GRADE.ASSESSMENT.WEIGHTS_INCOMPLETE',
      message:
        'Some assessments in this computation have a weight and some do not; set the missing weights.',
      assessments_without_weight: missing,
    });
  }
}

/**
 * THE weight rule's refusal, shared by every weighted computation (JS and SQL):
 * `weightedCount` assessments carry a weight and `missing` do not. Some of each
 * is refused; all-null (equal weights) and fully weighted pass.
 */
export function assertWeightsComplete(
  weightedCount: number,
  missing: AssessmentWithoutWeight[],
): void {
  if (weightedCount > 0 && missing.length > 0) {
    throw new AssessmentWeightsIncompleteException(missing);
  }
}

/**
 * Weight rule: all-null weights weigh equally (1 each); a mix is refused; a
 * fully weighted computation uses the stored weights.
 */
function weightFor(
  grades: GradeForAverage[],
  weights: ReadonlyMap<string, DecimalInput>,
  names: ReadonlyMap<string, string> | undefined,
): (grade: GradeForAverage) => Prisma.Decimal {
  const stored = (grade: GradeForAverage): DecimalInput =>
    grade.assessment_id ? weights.get(grade.assessment_id) : null;
  const counted = grades.filter((grade) => decimal(grade.max_marks).gt(0));
  const missing = new Map<string | null, AssessmentWithoutWeight>();
  let weighted = 0;
  for (const grade of counted) {
    if (stored(grade) != null) {
      weighted += 1;
    } else if (!missing.has(grade.assessment_id ?? null)) {
      missing.set(grade.assessment_id ?? null, {
        assessment_id: grade.assessment_id ?? null,
        name: (grade.assessment_id && names?.get(grade.assessment_id)) || null,
      });
    }
  }
  assertWeightsComplete(weighted, [...missing.values()]);
  return (grade) => decimal(weighted > 0 ? stored(grade) : 1);
}

/**
 * Keep marks and assessment weights in Decimal until the response boundary.
 * Binary Number arithmetic turns the valid exact result 64.225 into 64.22;
 * explicit half-up rounding must return the user-visible 64.23.
 */
export function calculateWeightedAverage(
  grades: GradeForAverage[],
  weights: ReadonlyMap<string, DecimalInput>,
  assessmentNames?: ReadonlyMap<string, string>,
): WeightedAverageResult {
  const weightOf = weightFor(grades, weights, assessmentNames);
  let weightedSum = decimal(0);
  let totalWeight = decimal(0);

  for (const grade of grades) {
    const maxMarks = decimal(grade.max_marks);
    if (!maxMarks.gt(0)) continue;
    const percentage = decimal(grade.marks_obtained).div(maxMarks).mul(100);
    const weight = weightOf(grade);
    weightedSum = weightedSum.add(percentage.mul(weight));
    totalWeight = totalWeight.add(weight);
  }

  const exactAverage = totalWeight.gt(0)
    ? weightedSum.div(totalWeight)
    : decimal(0);
  return {
    average: exactAverage
      .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP)
      .toNumber(),
    exactAverage: exactAverage.toNumber(),
    totalWeight: totalWeight.toNumber(),
  };
}
