/**
 * The stored shape of the evidence JSON columns (feature 14 FR-008). A currency
 * is a typed column and a metric id is the subject key: neither is stored in
 * JSON. Every other value is one of the declared keys.
 */
import type { Prisma } from '@prisma/client';
import { unavailable } from './evidence-guard';

/** The draft of a wire prerequisite, without its currency. */
export const WIRE_DRAFT_KEYS = [
  'account_ownership_ref',
  'callback_reconciliation_ref',
  'compliance_ref',
  'country_code',
  'fees_fx_ref',
  'refund_recovery_ref',
  'valid_until',
  'verified_at',
] as const;

export const EVIDENCE_PROJECTION_KEYS: Readonly<
  Record<string, readonly string[]>
> = {
  METRIC_VALUES: ['denominator', 'nonresponse_count', 'numerator'],
  GEOGRAPHY: ['filter_key', 'level', 'regions'],
  JOURNEY: [
    'admitted_in_profile',
    'cache_max_age_seconds',
    'journey',
    'mode',
    'surface',
  ],
  WIRE_PREREQUISITE: ['country_code'],
};

/** What a publication keeps of the disclosed values of its family. */
export function storedProjection(
  family: string,
  disclosed: Prisma.InputJsonObject,
): Prisma.InputJsonObject {
  const projection = { ...disclosed };
  if (family === 'METRIC_VALUES') delete projection.metric_id;
  const declared = EVIDENCE_PROJECTION_KEYS[family] ?? [];
  if (Object.keys(projection).some((key) => !declared.includes(key)))
    unavailable('ALUMNI.EVIDENCE.PROJECTION_INVALID');
  return projection;
}

/** What a reader gets: a metric version names its metric by its subject key. */
export function publishedData(
  family: string,
  subjectKey: string,
  projection: Prisma.JsonValue,
): Prisma.JsonValue {
  if (family !== 'METRIC_VALUES') return projection;
  if (!projection || typeof projection !== 'object') return projection;
  return Array.isArray(projection)
    ? projection
    : { metric_id: subjectKey, ...projection };
}
