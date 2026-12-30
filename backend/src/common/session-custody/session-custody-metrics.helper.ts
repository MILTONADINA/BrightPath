/**
 * BPA-SESSION-CUSTODY - Observability signals (spec Observability & Operations).
 *
 *   custody_claim_verdict_total{verdict}      counter, verdict in a closed set
 *   security_parameter_unbound_total          current unbound-constant count of
 *                                             the latest comparison (alert > 0)
 *   legacy_credential_columns_present{column} gauge, 0/1 per legacy column
 *   custody_evidence_receipt_age_seconds      age of the newest custody receipt
 *
 * The backend has no metrics library (no prom-client, no /metrics route), and
 * this feature adds no route (spec API Requirements). The signals therefore
 * live in this process-local registry, rendered in Prometheus text exposition
 * format by renderSessionCustodyMetrics() and emitted as one structured log
 * line per update. Labels are a closed allowlist (`verdict`, `column`) with
 * closed values: a tenant, school, principal or any other label is refused.
 */
import {
  LEGACY_CREDENTIAL_COLUMNS,
  type LegacyCredentialColumn,
} from './legacy-credential.helper';

export const CUSTODY_VERDICT_LABELS = [
  'no_claim',
  'proposal',
  'accepted',
  'rejected',
] as const;
export type CustodyVerdictLabel = (typeof CUSTODY_VERDICT_LABELS)[number];

/** Derived from the FR-007/FR-009 catalogue; never re-listed here. */
export const LEGACY_GAUGE_COLUMNS: readonly LegacyCredentialColumn[] =
  LEGACY_CREDENTIAL_COLUMNS.map((c) => c.column);
export type LegacyGaugeColumn = LegacyCredentialColumn;

export const SESSION_CUSTODY_METRIC_NAMES = [
  'custody_claim_verdict_total',
  'security_parameter_unbound_total',
  'legacy_credential_columns_present',
  'custody_evidence_receipt_age_seconds',
] as const;

/** The only label keys any custody signal may carry. */
export const ALLOWED_METRIC_LABELS: readonly string[] = ['verdict', 'column'];

interface Registry {
  verdicts: Record<CustodyVerdictLabel, number>;
  unbound: number | null;
  legacy: Record<LegacyGaugeColumn, 0 | 1 | null>;
  newestReceiptAt: Date | null;
}

function empty(): Registry {
  return {
    verdicts: { no_claim: 0, proposal: 0, accepted: 0, rejected: 0 },
    unbound: null,
    legacy: Object.fromEntries(
      LEGACY_GAUGE_COLUMNS.map((c) => [c, null]),
    ) as Record<LegacyGaugeColumn, 0 | 1 | null>,
    newestReceiptAt: null,
  };
}

let registry: Registry = empty();
type MetricSink = (line: string) => void;
let sink: MetricSink | null = null;

/** Optional structured-log sink (one JSON line per update). */
export function setSessionCustodyMetricSink(next: MetricSink | null): void {
  sink = next;
}

export function assertMetricLabels(labels: Record<string, string>): void {
  for (const key of Object.keys(labels)) {
    if (!ALLOWED_METRIC_LABELS.includes(key)) {
      throw new Error(`custody metric label "${key}" is not allowed`);
    }
  }
}

function emit(
  name: string,
  value: number,
  labels: Record<string, string> = {},
) {
  assertMetricLabels(labels);
  sink?.(JSON.stringify({ metric: name, value, labels }));
}

export function recordCustodyVerdict(verdict: string): void {
  if (!(CUSTODY_VERDICT_LABELS as readonly string[]).includes(verdict)) {
    throw new Error('custody verdict label outside the closed set');
  }
  const v = verdict as CustodyVerdictLabel;
  registry.verdicts[v] += 1;
  emit('custody_claim_verdict_total', registry.verdicts[v], { verdict: v });
}

export function setSecurityParameterUnbound(count: number): void {
  const n = Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
  registry.unbound = n;
  emit('security_parameter_unbound_total', n);
}

export function setLegacyColumnsPresent(
  gauge: Readonly<Record<LegacyGaugeColumn, 0 | 1>>,
): void {
  for (const column of LEGACY_GAUGE_COLUMNS) {
    registry.legacy[column] = gauge[column] === 1 ? 1 : 0;
    emit('legacy_credential_columns_present', registry.legacy[column] ?? 0, {
      column,
    });
  }
}

export function observeCustodyReceipt(
  createdAt: Date | null | undefined,
): void {
  if (!createdAt) return;
  if (!registry.newestReceiptAt || createdAt > registry.newestReceiptAt) {
    registry.newestReceiptAt = createdAt;
  }
}

export interface SessionCustodyMetricSample {
  readonly name: (typeof SESSION_CUSTODY_METRIC_NAMES)[number];
  readonly labels: Readonly<Record<string, string>>;
  readonly value: number;
}

/** Current samples; unset gauges are omitted (never reported as healthy). */
export function snapshotSessionCustodyMetrics(
  now: Date = new Date(),
): SessionCustodyMetricSample[] {
  const out: SessionCustodyMetricSample[] = CUSTODY_VERDICT_LABELS.map(
    (verdict) => ({
      name: 'custody_claim_verdict_total' as const,
      labels: { verdict },
      value: registry.verdicts[verdict],
    }),
  );
  if (registry.unbound !== null) {
    out.push({
      name: 'security_parameter_unbound_total',
      labels: {},
      value: registry.unbound,
    });
  }
  for (const column of LEGACY_GAUGE_COLUMNS) {
    const value = registry.legacy[column];
    if (value !== null) {
      out.push({
        name: 'legacy_credential_columns_present',
        labels: { column },
        value,
      });
    }
  }
  if (registry.newestReceiptAt) {
    const age = Math.max(
      0,
      Math.floor((now.getTime() - registry.newestReceiptAt.getTime()) / 1000),
    );
    out.push({
      name: 'custody_evidence_receipt_age_seconds',
      labels: {},
      value: age,
    });
  }
  return out;
}

/** Prometheus text exposition of the snapshot. */
export function renderSessionCustodyMetrics(now: Date = new Date()): string {
  return snapshotSessionCustodyMetrics(now)
    .map((s) => {
      const labels = Object.entries(s.labels)
        .map(([k, v]) => `${k}="${v}"`)
        .join(',');
      return `${s.name}${labels ? `{${labels}}` : ''} ${s.value}`;
    })
    .join('\n');
}

/** Test seam: resets the process-local registry. */
export function resetSessionCustodyMetrics(): void {
  registry = empty();
}
