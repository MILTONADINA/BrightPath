/**
 * Feature 91 (FR-011, US-91.6): the learner/instructor competency progress
 * projection. GET /tvet/students/:studentId/competency-progress returns the
 * exact denominator, the rule versions in force, a separate count per state,
 * the stated formula and a page (at most 100) of per-unit rows.
 *
 * The mapper never invents or defaults a state: a missing count, a non-numeric
 * value or counts that do not partition the denominator are a malformed
 * response, shown as an error, never as zeros. Unknown unit states are kept as
 * the raw backend value. Read-only and online-only.
 */
import { useQuery } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import { unwrapCompetency } from '@/pages/tvet/competency-attempts/competency-contract';

/** Mirrors backend TVET_COMPETENCY_COUNT_KEYS. */
export const COMPETENCY_PROGRESS_COUNT_KEYS = [
  'competent',
  'notYetCompetent',
  'unassessed',
  'missing',
  'pending',
  'conflicted',
  'invalidated',
] as const;
export type CompetencyProgressCountKey = (typeof COMPETENCY_PROGRESS_COUNT_KEYS)[number];

export interface CompetencyProgressUnit {
  unitKey: string;
  unitVersionId: string;
  /** Raw projection state (unassessed, missing, pending, conflicted, invalidated, assessed). */
  state: string;
  /** Rule vocabulary value; only set when assessed. */
  result: string | null;
  competent: boolean;
  ruleVersionId: string;
  componentOutcomeIds: string[];
}

export interface CompetencyProgress {
  denominator: number;
  ruleVersionIds: string[];
  counts: Record<CompetencyProgressCountKey, number>;
  percentage: number | null;
  formula: string;
  emptyReason: string | null;
  snapshotAt: string | null;
  units: CompetencyProgressUnit[];
  page: number;
  limit: number;
  total: number;
}

export interface CompetencyProgressScope {
  organizationId: string | null;
  studentId: string;
  programId: string;
}

export class CompetencyProgressShapeError extends Error {
  constructor(field: string) {
    super(`Malformed competency progress response: ${field}`);
    this.name = 'CompetencyProgressShapeError';
  }
}

const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;

function need<T>(ok: boolean, value: T, field: string): T {
  if (!ok) throw new CompetencyProgressShapeError(field);
  return value;
}

function mapUnit(raw: unknown, i: number): CompetencyProgressUnit {
  const u = (raw ?? {}) as Record<string, unknown>;
  const d = (u.derivation ?? {}) as Record<string, unknown>;
  const at = `units[${i}]`;
  return {
    unitKey: need(typeof u.unitKey === 'string', u.unitKey as string, `${at}.unitKey`),
    unitVersionId: need(typeof u.unitVersionId === 'string', u.unitVersionId as string, `${at}.unitVersionId`),
    state: need(typeof u.state === 'string', u.state as string, `${at}.state`),
    result: need(u.result === null || typeof u.result === 'string', (u.result ?? null) as string | null, `${at}.result`),
    competent: need(typeof u.competent === 'boolean', u.competent as boolean, `${at}.competent`),
    ruleVersionId: need(typeof d.ruleVersionId === 'string', d.ruleVersionId as string, `${at}.derivation.ruleVersionId`),
    componentOutcomeIds: need(
      Array.isArray(d.componentOutcomeIds),
      (d.componentOutcomeIds as string[]) ?? [],
      `${at}.derivation.componentOutcomeIds`,
    ),
  };
}

/** Strict projection mapper: refuses rather than defaults. */
export function mapCompetencyProgress(payload: unknown): CompetencyProgress {
  const p = (payload ?? {}) as Record<string, unknown>;
  const rawCounts = (p.counts ?? null) as Record<string, unknown> | null;
  need(rawCounts !== null && typeof rawCounts === 'object', null, 'counts');
  const counts = {} as Record<CompetencyProgressCountKey, number>;
  for (const key of COMPETENCY_PROGRESS_COUNT_KEYS) {
    counts[key] = need(isCount(rawCounts![key]), rawCounts![key] as number, `counts.${key}`);
  }
  const denominator = need(isCount(p.denominator), p.denominator as number, 'denominator');
  const sum = COMPETENCY_PROGRESS_COUNT_KEYS.reduce((acc, k) => acc + counts[k], 0);
  need(sum === denominator, null, 'counts do not partition the denominator');
  const ruleVersionIds = need(
    Array.isArray(p.ruleVersionIds) && p.ruleVersionIds.every((r) => typeof r === 'string'),
    p.ruleVersionIds as string[],
    'ruleVersionIds',
  );
  const percentage = need(
    p.percentage === null || typeof p.percentage === 'number',
    p.percentage as number | null,
    'percentage',
  );
  need(!(denominator === 0 && percentage !== null), null, 'percentage with an empty denominator');
  const units = need(Array.isArray(p.units), p.units as unknown[], 'units').map(mapUnit);
  return {
    denominator,
    ruleVersionIds,
    counts,
    percentage,
    formula: need(typeof p.formula === 'string', p.formula as string, 'formula'),
    emptyReason: need(
      p.emptyReason === null || typeof p.emptyReason === 'string',
      (p.emptyReason ?? null) as string | null,
      'emptyReason',
    ),
    snapshotAt: typeof p.snapshotAt === 'string' ? p.snapshotAt : null,
    units,
    page: need(isCount(p.page), p.page as number, 'page'),
    limit: need(isCount(p.limit), p.limit as number, 'limit'),
    total: need(isCount(p.total), p.total as number, 'total'),
  };
}

export const COMPETENCY_PROGRESS_PAGE_SIZE = 50;

export const COMPETENCY_PROGRESS_KEYS = {
  progress: (s: CompetencyProgressScope, page: number, limit: number) =>
    ['tvet-competency', 'progress', s.organizationId, s.studentId, s.programId, page, limit] as const,
};

/** Existing route: GET /tvet/students/:studentId/competency-progress (paged, at most 100). */
export function useCompetencyProgress(
  scope: CompetencyProgressScope,
  page = 1,
  limit = COMPETENCY_PROGRESS_PAGE_SIZE,
) {
  const boundedLimit = Math.min(Math.max(limit, 1), 100);
  return useQuery({
    queryKey: COMPETENCY_PROGRESS_KEYS.progress(scope, page, boundedLimit),
    enabled: Boolean(scope.organizationId && scope.studentId && scope.programId),
    retry: false,
    queryFn: async () => {
      const res = await backendApi.get(`/tvet/students/${scope.studentId}/competency-progress`, {
        params: {
          organization_id: scope.organizationId,
          program_id: scope.programId,
          page,
          limit: boundedLimit,
        },
      });
      return mapCompetencyProgress(unwrapCompetency<unknown>(res.data));
    },
  });
}
