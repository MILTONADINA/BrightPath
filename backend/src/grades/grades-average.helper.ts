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

/**
 * Keep marks and assessment weights in Decimal until the response boundary.
 * Binary Number arithmetic turns the valid exact result 64.225 into 64.22;
 * explicit half-up rounding must return the user-visible 64.23.
 */
export function calculateWeightedAverage(
  grades: GradeForAverage[],
  weights: ReadonlyMap<string, DecimalInput>,
): WeightedAverageResult {
  let weightedSum = decimal(0);
  let totalWeight = decimal(0);

  for (const grade of grades) {
    const maxMarks = decimal(grade.max_marks);
    if (!maxMarks.gt(0)) continue;
    const percentage = decimal(grade.marks_obtained).div(maxMarks).mul(100);
    const weight = decimal(
      grade.assessment_id ? (weights.get(grade.assessment_id) ?? 1) : 1,
    );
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
