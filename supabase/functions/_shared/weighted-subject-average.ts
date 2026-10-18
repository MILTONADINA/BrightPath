// INV-CONTRACT-006 — "A rule MUST be implemented once, not per surface".
//
// The backend owns how a term's marks collapse into a subject score:
// `buildCardData` in backend/src/academic/report-cards/report-cards.helpers.ts
// groups grades BY SUBJECT and takes the WEIGHTED mean of that subject's
// assessments — Σ(percentage × weight) / Σweight, in Prisma.Decimal, rounded
// half-up to 2dp — then averages those per-subject scores for the overall.
//
// Two edge surfaces re-implemented that rule as an UNWEIGHTED mean over raw
// assessment rows: generate-report-card/report-data.ts (the printed card) and
// generate-student-report/report-helpers.ts (the JSON report). Both therefore
// published a different official average than the backend PDF for the same
// student, term and marks — Math 50% at weight 70 with 100% at weight 30 scored
// 75 instead of 65. Fixing only the reported one would leave the class open
// (INV-VERIFY-013), so the rule lives here once and both callers consume it.
//
// Decimal handling: `grades.percentage Decimal(5,2)`,
// `grades.marks_obtained Decimal(6,2)`, `grades.max_marks Int` and
// `assessments.weight Decimal(5,2)` (backend/prisma/schema.prisma +
// 0_baseline/migration.sql; backend/prisma/applied-ddl.sql alters none of
// them). @db.Decimal serialises to a JSON STRING, so everything below is scaled
// BigInt arithmetic: binary floats print the exact 64.225 as 64.22, which is
// exactly why the canonical helper uses Decimal ROUND_HALF_UP.

/** Decimal digits kept while parsing. Every column involved is <= 2dp. */
const SCALE = 6;
const SCALE_FACTOR = 10n ** BigInt(SCALE);

export interface WeightedMarkInput {
  /** Grouping key — `subject_id` first, exactly as the canonical helper does. */
  key: string;
  /** Display name for the collapsed row. */
  name: string;
  percentage?: string | number | null;
  marksObtained?: string | number | null;
  maxMarks?: string | number | null;
  /** Missing weight = ONE equal-weight contribution; explicit 0 = no weight. */
  weight?: string | number | null;
  remark?: string | null;
}

export interface WeightedSubjectScore {
  subject: string;
  /** Weighted mean, half-up to 2dp — the number the canonical PDF prints. */
  score: number;
  /** Unrounded weighted mean; the canonical card letters from this value. */
  exactScore: number;
  /** Marks that actually contributed to the score. */
  markCount: number;
  remarks: string;
}

export interface WeightedSubjectSummary {
  subjects: WeightedSubjectScore[];
  /** Mean of the rounded per-subject scores, as `buildCardData` computes it. */
  overallAverage: number;
}

/**
 * What to do with a mark whose percentage cannot be resolved from either the
 * stored column or marks/max_marks.
 *  - `"zero"`: score it 0, matching `new Prisma.Decimal(result.percentage ?? 0)`
 *    in the canonical helper (and the printed card's long-standing behaviour).
 *  - `"skip"`: drop it, matching the JSON student report, which has always
 *    excluded unusable grades from its counts rather than scoring them 0.
 * The weighting rule is identical either way — only this pre-existing
 * null policy differs, so it is named rather than silently unified.
 */
export type UnusableMarkPolicy = "zero" | "skip";

/** Parse an exact Decimal string/number into a BigInt scaled by 10^SCALE. */
export function toScaledDecimal(value: unknown): bigint | null {
  if (value === null || value === undefined || value === "") return null;
  const text = typeof value === "number"
    ? (Number.isFinite(value) ? value.toFixed(SCALE) : "")
    : String(value).trim();
  const match = /^([+-]?)(\d+)(?:\.(\d*))?$/.exec(text);
  if (!match) return null;
  const fraction = (match[3] ?? "").slice(0, SCALE).padEnd(SCALE, "0");
  const magnitude = BigInt(match[2]) * SCALE_FACTOR + BigInt(fraction);
  return match[1] === "-" ? -magnitude : magnitude;
}

/** Divide exactly, rounding halves AWAY FROM ZERO (Prisma ROUND_HALF_UP). */
export function roundHalfUpDiv(numerator: bigint, denominator: bigint): bigint {
  const negative = numerator < 0n;
  const magnitude = negative ? -numerator : numerator;
  const quotient = (2n * magnitude + denominator) / (2n * denominator);
  return negative ? -quotient : quotient;
}

/**
 * The mark's percentage, scaled, or null when nothing usable is present.
 *
 * `grades.percentage` is GENERATED in the database as
 * `marks_obtained / max_marks * 100`. When the column comes back NULL, that
 * same expression — not some second scoring rule — is what the column stands
 * for, so it is recomputed here rather than treated as a 0.
 */
function markPercentageScaled(mark: WeightedMarkInput): bigint | null {
  const stored = toScaledDecimal(mark.percentage);
  if (stored !== null) return stored;
  const marks = toScaledDecimal(mark.marksObtained);
  const maxMarks = toScaledDecimal(mark.maxMarks);
  if (marks === null || maxMarks === null || maxMarks <= 0n) return null;
  return roundHalfUpDiv(marks * 100n * SCALE_FACTOR, maxMarks);
}

function markWeightScaled(mark: WeightedMarkInput): bigint {
  const weight = toScaledDecimal(mark.weight);
  return weight === null ? SCALE_FACTOR : weight;
}

/**
 * Collapse marks to per-subject weighted scores plus the overall average,
 * preserving first-seen subject order the way `groupBy` + `map` does.
 */
export function summarizeWeightedSubjects(
  marks: WeightedMarkInput[],
  unusable: UnusableMarkPolicy = "zero",
): WeightedSubjectSummary {
  const grouped = new Map<string, WeightedMarkInput[]>();
  for (const mark of marks) {
    const bucket = grouped.get(mark.key);
    if (bucket) bucket.push(mark);
    else grouped.set(mark.key, [mark]);
  }

  const subjects: WeightedSubjectScore[] = [];
  let overallScaled2 = 0n;
  for (const subjectMarks of grouped.values()) {
    let weightedPercentage = 0n; // scale 2 * SCALE
    let totalWeight = 0n; // scale SCALE
    let markCount = 0;
    const remarks: string[] = [];
    for (const mark of subjectMarks) {
      const percentage = markPercentageScaled(mark);
      if (percentage === null && unusable === "skip") continue;
      const weight = markWeightScaled(mark);
      weightedPercentage += (percentage ?? 0n) * weight;
      totalWeight += weight;
      markCount += 1;
      if (typeof mark.remark === "string" && mark.remark.trim() !== "") {
        remarks.push(mark.remark);
      }
    }
    if (markCount === 0) continue;

    const positiveWeight = totalWeight > 0n;
    const score2 = positiveWeight
      ? roundHalfUpDiv(weightedPercentage * 100n, totalWeight * SCALE_FACTOR)
      : 0n;
    overallScaled2 += score2;
    subjects.push({
      subject: subjectMarks[0]?.name || "Unknown",
      score: Number(score2) / 100,
      exactScore: positiveWeight
        ? Number(weightedPercentage) / Number(totalWeight * SCALE_FACTOR)
        : 0,
      markCount,
      remarks: remarks.join("; "),
    });
  }

  return {
    subjects,
    overallAverage: subjects.length > 0
      ? Number(overallScaled2) / (100 * subjects.length)
      : 0,
  };
}
