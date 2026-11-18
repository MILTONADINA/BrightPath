import { Prisma } from '@prisma/client';
import { letterToPoints } from './grades-academic.helper';
import type { GradeRange } from './grades-scale.helper';

/**
 * FR-007 / US-90.4 (BP-BLUEPRINT-0582-001): applies the named, versioned GPA rule
 * to frozen course results. Every numerator and denominator follows the rule's
 * stated values; nothing is assumed. Input rules must already have passed
 * assertGpaRuleComplete (gpa-rule-completeness.helper.ts).
 *
 * Order: publication (done by the caller's read) -> withdrawn -> repeats -> credit
 * basis -> points from the scale -> rounding. Rows without a mapped letter are not
 * counted here; the projection refuses them separately as unmapped.
 */

export interface GpaRuleSourceRow {
  id: string;
  grade: string | null;
  credits_earned: Prisma.Decimal | number | string | null;
  semester_id: string | null;
  course_id?: string | null;
  status?: string | null;
  enrollment_date?: Date | string | null;
  created_at?: Date | string | null;
  courses: { credit_hours: number } | null;
}

export interface GpaSummary {
  cumulativeGpa: number;
  totalCredits: number;
  totalGradePoints: number;
}

export interface GpaRuleApplication {
  selected: GpaRuleSourceRow[];
  summary: GpaSummary;
}

type Treatments = Record<string, unknown>;

const toDecimal = (
  value: Prisma.Decimal | number | string | null | undefined,
) => new Prisma.Decimal(value == null ? 0 : String(value));

const time = (value: Date | string | null | undefined): number => {
  if (value == null) return 0;
  const parsed = new Date(value).getTime();
  return Number.isFinite(parsed) ? parsed : 0;
};

/** Keep the latest attempt per course; ties broken by enrolment date, then created_at, then id. */
function latestAttemptPerCourse(rows: GpaRuleSourceRow[]): GpaRuleSourceRow[] {
  const latest = new Map<string, GpaRuleSourceRow>();
  for (const row of rows) {
    const key = row.course_id ?? row.id;
    const current = latest.get(key);
    if (!current || newerAttempt(row, current)) latest.set(key, row);
  }
  return [...latest.values()];
}

function newerAttempt(a: GpaRuleSourceRow, b: GpaRuleSourceRow): boolean {
  const byEnrol = time(a.enrollment_date) - time(b.enrollment_date);
  if (byEnrol !== 0) return byEnrol > 0;
  const byCreated = time(a.created_at) - time(b.created_at);
  if (byCreated !== 0) return byCreated > 0;
  return a.id > b.id;
}

/** Credits for the rule's credit basis; a row with no positive credits is not counted. */
function creditsFor(row: GpaRuleSourceRow, basis: unknown): Prisma.Decimal {
  if (basis === 'attempted_credits') {
    return toDecimal(row.courses?.credit_hours ?? 0);
  }
  return toDecimal(row.credits_earned ?? row.courses?.credit_hours ?? 0);
}

export function applyGpaRule(
  rows: GpaRuleSourceRow[],
  treatments: Treatments,
  scale?: GradeRange[] | null,
): GpaRuleApplication {
  let eligible = rows;
  if (treatments.withdrawn === 'exclude') {
    eligible = eligible.filter((row) => row.status !== 'withdrawn');
  }
  if (treatments.repeats === 'latest_attempt') {
    eligible = latestAttemptPerCourse(eligible);
  }
  let totalCredits = toDecimal(0);
  let totalPoints = toDecimal(0);
  const selected: GpaRuleSourceRow[] = [];
  for (const row of eligible) {
    if (!row.grade) continue;
    const credits = creditsFor(row, treatments.attempted_vs_earned);
    if (!credits.gt(0)) continue;
    // Selected before the scale lookup so an unmapped letter is refused by the
    // caller rather than silently dropped.
    selected.push(row);
    const points = letterToPoints(row.grade, scale);
    if (points == null) continue;
    totalCredits = totalCredits.add(credits);
    totalPoints = totalPoints.add(toDecimal(points).mul(credits));
  }
  const rounded = (value: Prisma.Decimal): number =>
    value.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP).toNumber();
  return {
    selected,
    summary: {
      cumulativeGpa: totalCredits.gt(0)
        ? rounded(totalPoints.div(totalCredits))
        : 0,
      totalCredits: totalCredits.toNumber(),
      totalGradePoints: rounded(totalPoints),
    },
  };
}
