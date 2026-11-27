/**
 * features/feature-09 FR-026 (BP-GLOBAL-AC-011) and the Observability & Operations
 * section. Each operational signal names its owner, its threshold and its runbook.
 * Every threshold is PROVISIONAL per OPS-ALERTING-THRESHOLDS: it is confirmed per
 * communication profile and may not be treated as an agreed SLO until then.
 */

export const COMM_SIGNAL_OWNER =
  'on-call role named by OWNER-OPS-001 (or its successor)';
export const COMM_OUTBOX_RUNBOOK = 'docs/ops/RUNBOOKS/COMMUNICATION_OUTBOX.md';

export type CommSignalSeverity = 'page' | 'ticket';

export interface CommSignalDefinition {
  id: string;
  metric: string;
  description: string;
  severity: CommSignalSeverity;
  /** Threshold in seconds, or in school days for moderation_open_age. */
  threshold: number;
  unit: 'seconds' | 'school_days';
  owner: string;
  runbook: string;
  provisional: true;
}

const HOUR = 3600;

export const COMM_SIGNAL_CATALOGUE: readonly CommSignalDefinition[] = [
  {
    id: 'COMM-SIG-INDETERMINATE-PAID',
    metric: 'comm_indeterminate_age_seconds{channel_class="paid"}',
    description:
      'Oldest indeterminate operation on a paid channel (SMS) is older than 1 hour.',
    severity: 'page',
    threshold: HOUR,
    unit: 'seconds',
    owner: COMM_SIGNAL_OWNER,
    runbook: `${COMM_OUTBOX_RUNBOOK}#indeterminate-operations`,
    provisional: true,
  },
  {
    id: 'COMM-SIG-INDETERMINATE-UNPAID',
    metric: 'comm_indeterminate_age_seconds{channel_class="unpaid"}',
    description:
      'Oldest indeterminate operation on email or in-app is older than 24 hours.',
    severity: 'page',
    threshold: 24 * HOUR,
    unit: 'seconds',
    owner: COMM_SIGNAL_OWNER,
    runbook: `${COMM_OUTBOX_RUNBOOK}#indeterminate-operations`,
    provisional: true,
  },
  {
    id: 'COMM-SIG-OUTBOX-AGE',
    metric: 'comm_outbox_oldest_age_seconds',
    description:
      'Oldest dispatchable queued row (not deferred by quiet hours) is older than 10 minutes.',
    severity: 'ticket',
    threshold: 10 * 60,
    unit: 'seconds',
    owner: COMM_SIGNAL_OWNER,
    runbook: `${COMM_OUTBOX_RUNBOOK}#outbox-backlog`,
    provisional: true,
  },
  {
    id: 'COMM-SIG-UNTRIAGED-REPORTS',
    metric: 'moderation_open_age_seconds{state="untriaged"}',
    description:
      'An untriaged report has been open for more than 2 school days.',
    severity: 'ticket',
    threshold: 2,
    unit: 'school_days',
    owner: COMM_SIGNAL_OWNER,
    runbook: `${COMM_OUTBOX_RUNBOOK}#untriaged-reports`,
    provisional: true,
  },
];

export type CommSignalStatus = 'ok' | 'firing' | 'unknown';

export interface CommSignalReading {
  id: string;
  severity: CommSignalSeverity;
  status: CommSignalStatus;
  /** Observed value in the signal's unit; null when it cannot be measured. */
  value: number | null;
  threshold: number;
  unit: CommSignalDefinition['unit'];
  owner: string;
  runbook: string;
  provisional: true;
}

/**
 * Evaluates the catalogue against observed values keyed by signal id. A signal with no
 * observation reads 'unknown', never 'ok': an unmeasured signal is not a healthy one.
 */
export function evaluateCommSignals(
  observed: Readonly<Record<string, number | null | undefined>>,
): CommSignalReading[] {
  return COMM_SIGNAL_CATALOGUE.map((signal) => {
    const value = observed[signal.id];
    const measured = typeof value === 'number' && Number.isFinite(value);
    return {
      id: signal.id,
      severity: signal.severity,
      status: !measured
        ? 'unknown'
        : value > signal.threshold
          ? 'firing'
          : 'ok',
      value: measured ? value : null,
      threshold: signal.threshold,
      unit: signal.unit,
      owner: signal.owner,
      runbook: signal.runbook,
      provisional: true,
    };
  });
}
