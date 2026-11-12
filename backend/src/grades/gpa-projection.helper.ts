import { createHash } from 'crypto';
import { Prisma } from '@prisma/client';
import { letterToPoints } from './grades-academic.helper';
import type { GradeRange } from './grades-scale.helper';

/**
 * FR-009 / US-90.5 (BP-BLUEPRINT-0583-001): the content address of a GPA projection.
 * It binds the rule version, the grading scale and the exact frozen course results
 * (id, letter, credits, points) that were used. Rows are sorted by id and object
 * keys are sorted, so the same frozen inputs give the same address in any process,
 * whatever order the rows were read in.
 */

export interface GpaSourceRow {
  id: string;
  grade: string | null;
  credits_earned: Prisma.Decimal | number | string | null;
  semester_id: string | null;
  courses: { credit_hours: number } | null;
}

export interface GpaFrozenSourceRow {
  id: string;
  grade: string;
  credits: string;
  points: string;
}

/** Stable JSON: object keys sorted recursively; array order is preserved. */
export function stableStringify(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(',')}]`;
  }
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, item]) => item !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries
      .map(([key, item]) => `${JSON.stringify(key)}:${stableStringify(item)}`)
      .join(',')}}`;
  }
  return JSON.stringify(value ?? null);
}

/**
 * Freeze the source rows as the projection will use them. A row's credits follow
 * the calculation's own rule (earned, else catalogue hours, else 0). A letter the
 * scale does not define is returned in `unmapped` instead of being dropped.
 */
export function freezeSourceRows(
  rows: GpaSourceRow[],
  scale: GradeRange[],
  creditBasis: unknown = 'earned_credits',
): { frozen: GpaFrozenSourceRow[]; unmapped: string[] } {
  const unmapped = new Set<string>();
  const frozen: GpaFrozenSourceRow[] = [];
  for (const row of rows) {
    if (!row.grade) continue;
    const points = letterToPoints(row.grade, scale);
    if (points == null) {
      unmapped.add(row.grade);
      continue;
    }
    const credits = new Prisma.Decimal(
      creditBasis === 'attempted_credits'
        ? (row.courses?.credit_hours ?? 0)
        : (row.credits_earned ?? row.courses?.credit_hours ?? 0),
    );
    frozen.push({
      id: row.id,
      grade: row.grade,
      credits: credits.toFixed(),
      points: new Prisma.Decimal(points).toFixed(),
    });
  }
  frozen.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return { frozen, unmapped: [...unmapped].sort() };
}

export interface GpaContentInput {
  ruleVersionNo: number;
  rule: Record<string, unknown>;
  scale: GradeRange[];
  source: GpaFrozenSourceRow[];
}

/** The content address of one frozen projection input: `sha256:<64 hex>`. */
export function gpaContentAddress(input: GpaContentInput): string {
  const canonical = stableStringify({
    schema: 'gpa-projection/v1',
    rule_version_no: input.ruleVersionNo,
    rule: input.rule,
    scale: input.scale,
    source: input.source,
  });
  return `sha256:${createHash('sha256').update(canonical).digest('hex')}`;
}
