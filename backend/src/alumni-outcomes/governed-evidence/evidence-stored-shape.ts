/**
 * The stored shape of governed evidence (feature 14 FR-008). A publication is a
 * record: its values are frozen in typed columns of the publication row, so no
 * later edit of another table changes a published answer. The only JSON is a
 * wire draft's five reference texts.
 */
import type { Prisma } from '@prisma/client';
import { unavailable } from './evidence-guard';

export const WIRE_DRAFT_KEYS = [
  'account_ownership_ref',
  'callback_reconciliation_ref',
  'compliance_ref',
  'fees_fx_ref',
  'refund_recovery_ref',
] as const;

/** What a wire draft keeps in JSON, beside its typed columns. */
export function storedWireDraft(
  values: Readonly<Record<string, string>>,
): Prisma.InputJsonObject {
  const declared: readonly string[] = WIRE_DRAFT_KEYS;
  if (Object.keys(values).some((key) => !declared.includes(key)))
    unavailable('ALUMNI.EVIDENCE.PROJECTION_INVALID');
  return { ...values };
}

/** The value names each published family answers with. */
const PUBLISHED: Readonly<Record<string, readonly string[]>> = {
  METRIC_VALUES: [
    'metric_id',
    'numerator',
    'denominator',
    'nonresponse_count',
  ],
  GEOGRAPHY: ['level', 'filter_key', 'regions'],
  JOURNEY: [
    'journey',
    'surface',
    'mode',
    'admitted_in_profile',
    'cache_max_age_seconds',
  ],
};

interface Region {
  region_code: string;
  count: number;
}

/** The typed columns a publication writes from its disclosed values. */
export function frozenValues(
  family: string,
  disclosed: Prisma.InputJsonObject,
) {
  const declared = PUBLISHED[family] ?? [];
  if (Object.keys(disclosed).some((key) => !declared.includes(key)))
    unavailable('ALUMNI.EVIDENCE.PROJECTION_INVALID');
  // The metric is the subject key: it is not stored twice.
  const { metric_id: _metric, regions, ...values } = disclosed;
  if (family !== 'GEOGRAPHY') return values;
  const cells = regions as unknown as Region[];
  return {
    ...values,
    region_codes: cells.map((cell) => cell.region_code),
    region_counts: cells.map((cell) => cell.count),
  };
}

export interface FrozenRow {
  numerator?: number | null;
  denominator?: number | null;
  nonresponse_count?: number | null;
  level?: string | null;
  filter_key?: string | null;
  region_codes?: string[];
  region_counts?: number[];
  journey?: string | null;
  surface?: string | null;
  mode?: string | null;
  admitted_in_profile?: string | null;
  cache_max_age_seconds?: number | null;
}

/** What a reader gets back from the publication's own columns. */
export function publishedData(
  family: string,
  subjectKey: string,
  row: FrozenRow,
): Prisma.JsonObject {
  if (family === 'METRIC_VALUES')
    return {
      metric_id: subjectKey,
      numerator: row.numerator ?? null,
      denominator: row.denominator ?? null,
      nonresponse_count: row.nonresponse_count ?? null,
    };
  if (family === 'GEOGRAPHY') {
    const counts = row.region_counts ?? [];
    return {
      level: row.level ?? null,
      filter_key: row.filter_key ?? null,
      // Missing columns are not an empty region list: the reader refuses null.
      regions: row.region_codes
        ? row.region_codes.map((region_code, index) => ({
            region_code,
            count: counts[index] ?? null,
          }))
        : null,
    };
  }
  return {
    journey: row.journey ?? null,
    surface: row.surface ?? null,
    mode: row.mode ?? null,
    admitted_in_profile: row.admitted_in_profile ?? null,
    cache_max_age_seconds: row.cache_max_age_seconds ?? null,
  };
}
