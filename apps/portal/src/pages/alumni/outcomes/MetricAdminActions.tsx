/**
 * FR-002 administrator actions on one metric: withdraw an unsupported claim
 * (revocation, not an edit) and engage the kill switch. Both are
 * compare-and-set on the metric version; without a known version the actions
 * stay disabled rather than guessing. One idempotency key per attempt is kept
 * until the server confirms, so a retry after a lost response replays.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { useContentIntent } from '@/pages/alumni/outcomes-receipts/useContentIntent';
import {
  classifyAlumniOutcomesError,
  engageAlumniMetricKillSwitch,
  METRIC_WITHDRAWAL_REASONS,
  withdrawAlumniMetric,
  type MetricWithdrawalReason,
} from '@/lib/api/alumni-outcomes';

const REASON_LABELS: Record<MetricWithdrawalReason, string> = {
  SOURCE_EVIDENCE_MISSING: 'Source evidence missing',
  NONRESPONSE_EVIDENCE_MISSING: 'Nonresponse evidence missing',
  DENOMINATOR_INVALID: 'Denominator invalid',
  CORRECTION_ISSUED: 'Correction issued',
  SMALL_COHORT_DISCLOSURE: 'Small-cohort disclosure',
};

const FAILURE_COPY: Record<string, string> = {
  CONFLICT: 'The metric changed since it was loaded. Reload and try again.',
  DENIED: 'You do not hold the grant for this change.',
  DISABLED: 'This operation is not available in this release.',
  OFFLINE: 'You are offline. Nothing was sent and nothing is saved locally.',
  NOT_FOUND: 'This metric no longer exists in your school.',
};

export interface MetricAdminActionsProps {
  orgId: string;
  metricId: string;
  version: number | null;
  withdrawn: boolean;
  onWithdrawn: (version: number) => void;
  onKillSwitch: (version: number) => void;
}

export function MetricAdminActions(props: MetricAdminActionsProps) {
  const { orgId, metricId, version, withdrawn, onWithdrawn, onKillSwitch } = props;
  const [reason, setReason] = useState<MetricWithdrawalReason>('CORRECTION_ISSUED');
  const [correctionRef, setCorrectionRef] = useState('');
  const refresh = ['alumni-outcomes', 'metrics', orgId] as const;
  const withdraw = useContentIntent<{
    org: string; id: string; version: number; reason: MetricWithdrawalReason; ref: string;
  }>(
    'metric-withdraw',
    async (v, intent) => {
      const res = await withdrawAlumniMetric(v.org, v.id, intent, {
        expected_version: v.version, reason_code: v.reason, correction_ref: v.ref,
      });
      onWithdrawn(res.version);
    },
    refresh,
  );
  const kill = useContentIntent<{ org: string; id: string; version: number }>(
    'metric-kill',
    async (v, intent) => {
      const res = await engageAlumniMetricKillSwitch(v.org, v.id, intent, v.version);
      onKillSwitch(res.version);
    },
    refresh,
  );
  const runWithdraw = () =>
    withdraw.mutate({
      org: orgId, id: metricId, version: version as number, reason, ref: correctionRef.trim(),
    });

  if (version === null) {
    return (
      <Alert severity="info" variant="outlined" role="note">
        Withdraw and kill switch need the metric version, which this view does not have.
      </Alert>
    );
  }
  const failure = withdraw.error ?? kill.error;
  const failureKind = failure ? classifyAlumniOutcomesError(failure).kind : null;
  const busy = withdraw.isPending || kill.isPending;

  return (
    <Box component="form" aria-label="Metric administration" sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 1 }}
      onSubmit={(e) => { e.preventDefault(); if (correctionRef.trim()) runWithdraw(); }}>
      <TextField select size="small" label="Withdrawal reason" value={reason} disabled={withdrawn || busy}
        onChange={(e) => setReason(e.target.value as MetricWithdrawalReason)}>
        {METRIC_WITHDRAWAL_REASONS.map((r) => <MenuItem key={r} value={r}>{REASON_LABELS[r]}</MenuItem>)}
      </TextField>
      <TextField size="small" label="Correction record reference" required value={correctionRef}
        disabled={withdrawn || busy} inputProps={{ maxLength: 200 }}
        onChange={(e) => setCorrectionRef(e.target.value)} />
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        <Button type="submit" variant="outlined" color="error" disabled={withdrawn || busy || !correctionRef.trim()} sx={{ minHeight: 36 }}>
          {withdraw.isPending ? 'Withdrawing…' : 'Withdraw claim'}
        </Button>
        <Button type="button" variant="outlined" disabled={busy} onClick={() => kill.mutate({ org: orgId, id: metricId, version })} sx={{ minHeight: 36 }}>
          {kill.isPending ? 'Stopping…' : 'Engage kill switch'}
        </Button>
      </Box>
      {kill.isSuccess && (
        <Alert severity="success" role="status">Kill switch engaged. Collection and disclosure are stopped.</Alert>
      )}
      {failureKind && (
        <Alert severity="error" role="alert">
          {FAILURE_COPY[failureKind] ?? 'The change was not confirmed. Retry; the same request will be replayed, not repeated.'}
        </Alert>
      )}
    </Box>
  );
}
