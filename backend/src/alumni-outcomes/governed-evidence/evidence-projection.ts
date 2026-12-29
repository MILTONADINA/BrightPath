import type { Prisma } from '@prisma/client';
import { collectionAllowed } from '../alumni-metric-definition.helper';
import { projectGeography } from '../alumni-geography.helper';
import {
  suppressPartition,
  totalDisclosable,
} from '../alumni-outcome-suppression.helper';
import { selectJourneyMode } from '../alumni-journey-claims.helper';
import { leafWhere } from '../alumni-outcomes-scope.helper';
import type { AlumniOutcomesContext } from '../alumni-outcomes-scope.helper';
import type {
  GeographyReceipt,
  JourneyReceipt,
  MetricReceipt,
  VerifiedEvidence,
} from './evidence-contract';
import { grantedMembers, nonblank, unavailable } from './evidence-guard';

/**
 * What one receipt would publish. Deriving writes nothing: the creator's
 * submission and the reviewer's publication run the same checks, and only the
 * publication calls `write`.
 */
export interface Derivation {
  subjectKey: string;
  /** What a consumer may see; null means withheld (no number, no cell). */
  disclosed: Prisma.InputJsonObject | null;
  write: () => Promise<unknown>;
}

async function deriveMetric(
  tx: Prisma.TransactionClient,
  ctx: AlumniOutcomesContext,
  receipt: MetricReceipt,
  now: Date,
): Promise<Derivation> {
  const definition = await tx.alumni_metric_definitions.findFirst({
    where: { ...leafWhere(ctx), id: receipt.metricId },
  });
  if (
    !definition ||
    !collectionAllowed({
      ...definition,
      state: definition.state === 'ACTIVE' ? 'ACTIVE' : 'WITHDRAWN',
    }) ||
    definition.version !== receipt.definitionVersion ||
    definition.event_inventory_ref !== receipt.policy.sourceInventoryRef ||
    definition.purpose !== receipt.policy.purpose ||
    definition.min_cohort !== receipt.policy.minCohort ||
    receipt.reducer !== 'COUNT_MATCHES' ||
    receipt.denominatorRule !== 'GRANTED_POPULATION' ||
    !nonblank(receipt.nonresponseEvidenceRef) ||
    !/^[a-f0-9]{64}$/.test(receipt.cohortDigest)
  ) {
    unavailable('ALUMNI.EVIDENCE.DEFINITION_REQUIRED');
  }
  const members = grantedMembers(receipt, receipt.members, receipt.field, now);
  if (
    members.some(
      (m) => m.matches !== true && m.matches !== false && m.matches !== null,
    )
  ) {
    unavailable('ALUMNI.EVIDENCE.SOURCE_INVALID');
  }
  const min = receipt.policy.minCohort;
  const count = (value: boolean | null) =>
    members.filter((m) => m.matches === value).length;
  // The three answers partition the denominator, so one small cell would be
  // derivable from the others: any suppressed cell withholds every number.
  const open =
    totalDisclosable(members.length, min) &&
    suppressPartition(
      [
        { key: 'MATCHED', count: count(true) },
        { key: 'NOT_MATCHED', count: count(false) },
        { key: 'NONRESPONSE', count: count(null) },
      ],
      min,
    ).every((cell) => !cell.suppressed);
  const numbers = open
    ? {
        numerator: count(true),
        denominator: members.length,
        nonresponse_count: count(null),
      }
    : null;
  return {
    subjectKey: receipt.metricId,
    disclosed: numbers && { metric_id: receipt.metricId, ...numbers },
    // No denominator is invented when the authorized population is empty, and
    // a withheld value stores no number the existing metric read could show.
    write: () =>
      tx.alumni_metric_values.create({
        data: {
          ...leafWhere(ctx),
          id: receipt.id,
          metric_id: receipt.metricId,
          as_of: receipt.snapshotAt,
          cohort_digest: receipt.cohortDigest,
          numerator: numbers?.numerator ?? null,
          denominator: numbers?.denominator ?? null,
          nonresponse_count: numbers?.nonresponse_count ?? null,
          cohort_size: members.length,
          completeness: numbers
            ? 'COMPLETE'
            : members.length
              ? 'INCOMPLETE'
              : 'NOT_MEASURED',
          suppressed: !numbers,
          source_evidence_ref: receipt.sourceEvidenceRef,
          nonresponse_evidence_ref: receipt.nonresponseEvidenceRef,
          provenance: receipt.policy.versionRef,
        },
      }),
  };
}

function deriveGeography(
  tx: Prisma.TransactionClient,
  ctx: AlumniOutcomesContext,
  receipt: GeographyReceipt,
  now: Date,
): Derivation {
  if (
    !['COUNTRY', 'REGION'].includes(receipt.level) ||
    receipt.filterKey.length > 100
  ) {
    unavailable('ALUMNI.EVIDENCE.PRECISION_REFUSED');
  }
  const field =
    receipt.level === 'COUNTRY' ? 'LOCATION_COUNTRY' : 'LOCATION_REGION';
  const members = grantedMembers(receipt, receipt.members, field, now);
  const counts = new Map<string, number>();
  for (const member of members) {
    const code = receipt.level === 'COUNTRY' ? member.country : member.region;
    if (!nonblank(code) || !code || code.length > 20) {
      unavailable('ALUMNI.EVIDENCE.SOURCE_INVALID');
    }
    counts.set(code, (counts.get(code) ?? 0) + 1);
  }
  if (counts.size > 500) unavailable('ALUMNI.EVIDENCE.SOURCE_INVALID');
  const regions = [...counts]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([region_code, count]) => ({ region_code, count }));
  // Entire snapshot is withheld if it would disclose any suppressed cell.
  // Legacy consumers use a platform floor, not this policy's higher threshold.
  const projection = projectGeography(
    receipt.level,
    receipt.snapshotAt,
    regions,
    receipt.policy.minCohort,
  );
  const open =
    projection.total !== null && !projection.regions.some((r) => r.suppressed);
  return {
    subjectKey: `${receipt.level}:${receipt.filterKey}`,
    disclosed: open
      ? { level: receipt.level, filter_key: receipt.filterKey, regions }
      : null,
    write: async () => {
      if (!open) return;
      await tx.alumni_geography_projection.createMany({
        data: regions.map((region) => ({
          ...leafWhere(ctx),
          level: receipt.level,
          consent_level: receipt.level,
          ...region,
          filter_key: receipt.filterKey,
          as_of: receipt.snapshotAt,
        })),
      });
    },
  };
}

function deriveJourney(
  tx: Prisma.TransactionClient,
  ctx: AlumniOutcomesContext,
  receipt: JourneyReceipt,
  now: Date,
): Derivation {
  const e = receipt.evidence;
  if (
    ![
      e.journey,
      e.surface,
      e.admitted_in_profile,
      e.consent_evidence_ref,
      e.privacy_evidence_ref,
      e.recovery_evidence_ref,
    ].every(nonblank)
  )
    unavailable('ALUMNI.EVIDENCE.JOURNEY_REQUIRED');
  // Verification of cache/profile receipts belongs to the authenticated reader.
  // A string pointing to an unverified signature is never sufficient.
  const cacheCurrent =
    receipt.cacheVerifiedUntil !== null &&
    receipt.cacheVerifiedUntil.getTime() > now.getTime();
  const mode = cacheCurrent ? selectJourneyMode(e) : 'CONNECTED_ONLY';
  const cached = mode === 'SIGNED_CACHE';
  return {
    subjectKey: `${e.journey}:${e.surface}`,
    disclosed: {
      journey: e.journey,
      surface: e.surface,
      mode,
      admitted_in_profile: e.admitted_in_profile,
      cache_max_age_seconds: cached ? e.cache_max_age_seconds : null,
    },
    write: () =>
      tx.alumni_journey_evidence.create({
        data: {
          ...leafWhere(ctx),
          ...e,
          id: receipt.id,
          mode,
          cache_signature_ref: cached ? e.cache_signature_ref : null,
          cache_max_age_seconds: cached ? e.cache_max_age_seconds : null,
        },
      }),
  };
}

export async function derive(
  tx: Prisma.TransactionClient,
  ctx: AlumniOutcomesContext,
  receipt: VerifiedEvidence,
  now: Date,
): Promise<Derivation> {
  if (receipt.family === 'METRIC_VALUES') {
    return deriveMetric(tx, ctx, receipt, now);
  }
  return receipt.family === 'GEOGRAPHY'
    ? deriveGeography(tx, ctx, receipt, now)
    : deriveJourney(tx, ctx, receipt, now);
}
