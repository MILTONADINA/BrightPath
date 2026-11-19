/**
 * Feature 40 harness scenarios built only from the shared UX components
 * (TEST ONLY). Backend traffic goes through `backendApi` to
 * /api/v1/__ux-harness/*, which the Playwright spec fulfils with page.route;
 * it never reaches a backend. `skipAuthentication` is set for that reason
 * only: the harness has no signed-in principal.
 */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { useCallback, useRef, useState } from 'react';
import type { UxEffectPreview, UxReconcileResult } from '@/lib/ux/ux-effect-confirmation';
import {
  attendanceResearchVerdict,
  outcomeClaimVerdict,
  releaseGateVerdict,
  type UxAttendanceSession,
  type UxEvidenceRecord,
  type UxRegisterCommitMeasurement,
} from '@/lib/ux/ux-evidence-gates';
import { ChartWithTable } from '@/components/ux/ChartWithTable';
import { EffectConfirmationDialog } from '@/components/ux/EffectConfirmationDialog';
import { OutcomeUnknownStatus } from '@/components/ux/OutcomeUnknownStatus';
import { PrincipalCacheBoundary } from '@/components/ux/PrincipalCacheBoundary';
import { ResponsiveDataTable } from '@/components/ux/ResponsiveDataTable';
import { StatusChip } from '@/components/ux/StatusChip';
import { UxAttendanceResearchStatus, UxOutcomeClaimStatus, UxReleaseGateStatus } from '@/components/ux/UxEvidenceGateStatus';
import { createBackendEffectCommitter, createBackendStatusChecker, fetchEffectPreview } from '@/components/ux/ux-backend-adapters';

const HARNESS = { skipAuthentication: true };

interface Learner {
  id: string;
  name: string;
  className: string;
  status: string;
  guardian: string;
  phone: string;
  address: string;
  term: string;
}

const LONG_NAME = 'Nnamdi Chukwuemeka Oluwaseun Adebayo-Okonkwo Mohamed Abdirahman Tesfaye Gebremedhin Wanjiru Kamau Mutua';

export function learners(count: number): Learner[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `learner-${i + 1}`,
    name: i === 0 ? LONG_NAME : i === 1 ? 'Amina' : `Learner ${String(i + 1).padStart(2, '0')}`,
    className: 'Grade 4 Blue',
    status: i % 5 === 0 ? 'Absent' : 'Present',
    guardian: `Guardian ${i + 1}`,
    phone: `+254 700 000 ${String(i).padStart(3, '0')}`,
    address: 'Plot 12, Off Ngong Road, Nairobi',
    term: 'Term 1',
  }));
}

export function LearnerTable({ count = 30 }: { count?: number }) {
  const [last, setLast] = useState<string | null>(null);
  return (
    <Box sx={{ display: 'grid', gap: 1, minWidth: 0, gridTemplateColumns: 'minmax(0, 1fr)' }}>
      <ResponsiveDataTable
        caption="Grade 4 Blue register"
        rows={learners(count)}
        getRowId={(r) => r.id}
        getRowName={(r) => r.name}
        identifierLabel="Learner"
        emptyMessage="No learners are enrolled in this class yet. Ask the school office to enrol learners."
        columns={[
          { key: 'class', label: 'Class', render: (r) => r.className },
          { key: 'status', label: 'Status', render: (r) => <StatusChip tone={r.status === 'Present' ? 'success' : 'warning'} label={r.status} size="small" /> },
          { key: 'guardian', label: 'Guardian', render: (r) => r.guardian },
          { key: 'phone', label: 'Phone', render: (r) => <bdi dir="ltr">{r.phone}</bdi> },
          { key: 'address', label: 'Address', render: (r) => r.address },
          { key: 'term', label: 'Term', render: (r) => r.term },
        ]}
        rowActions={[{ label: 'Open', onClick: (r) => setLast(r.id) }]}
      />
      <Box role="status" aria-live="polite" data-testid="ux-last-action">
        {last ? `Opened ${last}` : ''}
      </Box>
    </Box>
  );
}

export function AttendanceChart() {
  const rows = [
    { week: 'Week 1', rate: 92 },
    { week: 'Week 2', rate: 88 },
    { week: 'Week 3', rate: 95 },
  ];
  return (
    <ChartWithTable
      title="Attendance by week"
      summary="Attendance was highest in week 3 (95 percent) and lowest in week 2 (88 percent)."
      chart={
        <svg width="200" height="100" role="img" aria-label="Attendance by week">
          {rows.map((r, i) => (
            <rect key={r.week} x={10 + i * 60} y={100 - r.rate} width="40" height={r.rate} fill="currentColor" />
          ))}
        </svg>
      }
      columns={[
        { key: 'week', label: 'Week' },
        { key: 'rate', label: 'Attendance (percent)', numeric: true },
      ]}
      rows={rows}
      rowKey={(r) => r.week}
    />
  );
}

const checkStatus = createBackendStatusChecker(
  (ref) => `/__ux-harness/effects/status/${encodeURIComponent(ref)}`,
  (p) => {
    const s = (p as { status?: unknown } | null)?.status;
    return s === 'CONFIRMED' || s === 'NOT_APPLIED' || s === 'STILL_UNKNOWN' ? (s as UxReconcileResult) : null;
  },
  HARNESS,
);

export function EffectConfirmationJourney() {
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<UxEffectPreview | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      setPreview(await fetchEffectPreview('/__ux-harness/effects/preview', HARNESS));
    } catch {
      setPreview(null);
    } finally {
      setLoading(false);
    }
  }, []);
  const commit = createBackendEffectCommitter('/__ux-harness/effects/commit', {}, HARNESS);
  return (
    <Box sx={{ display: 'grid', gap: 2, justifyItems: 'start' }}>
      <Button
        ref={trigger}
        variant="contained"
        data-testid="ux-trigger"
        sx={{ minHeight: 48 }}
        onClick={() => {
          setDone(false);
          setOpen(true);
          void load();
        }}
      >
        Review and confirm
      </Button>
      <Box role="status" aria-live="polite" data-testid="ux-committed">
        {done ? <StatusChip tone="success" label="Recorded by the server" /> : null}
      </Box>
      <EffectConfirmationDialog
        open={open}
        preview={preview}
        previewLoading={loading}
        onClose={() => setOpen(false)}
        onCommit={commit}
        onReviewAgain={load}
        onCommitted={() => setDone(true)}
        onCheckStatus={checkStatus}
        returnFocusRef={trigger}
      />
    </Box>
  );
}

export function OutcomeUnknownJourney() {
  return <OutcomeUnknownStatus reference="PAY-2026-000123" onCheckStatus={checkStatus} />;
}

/** Clean critical journey: table, chart and confirmation together. */
export function CleanJourney() {
  return (
    <Box sx={{ display: 'grid', gap: 3, minWidth: 0, gridTemplateColumns: 'minmax(0, 1fr)' }}>
      <LearnerTable count={12} />
      <AttendanceChart />
      <EffectConfirmationJourney />
    </Box>
  );
}

type EvidenceWindow = Window & {
  __uxEvidence?: UxEvidenceRecord[];
  __uxClaim?: { environment: string; deployedArtifactDigest: string };
  __uxAttendance?: { namedDevice: string | null; sessions: UxAttendanceSession[]; commit: UxRegisterCommitMeasurement | null };
};
const evidenceWindow = () => window as EvidenceWindow;

export function ReleaseGateScenario() {
  return <UxReleaseGateStatus verdict={releaseGateVerdict('attendance-register', evidenceWindow().__uxEvidence ?? [])} />;
}

export function OutcomeClaimScenario() {
  const claim = evidenceWindow().__uxClaim ?? { environment: 'unset', deployedArtifactDigest: '' };
  return <UxOutcomeClaimStatus verdict={outcomeClaimVerdict('attendance-register', claim, evidenceWindow().__uxEvidence ?? [])} />;
}

export function AttendanceGateScenario() {
  const input = evidenceWindow().__uxAttendance ?? { namedDevice: null, sessions: [], commit: null };
  return <UxAttendanceResearchStatus verdict={attendanceResearchVerdict(input)} />;
}

/** A shared, NOT partitioned store: exactly what would flash without the boundary. */
const sharedCache = new Map<string, string>();

function PrivateNote({ principal }: { principal: string }) {
  const [note] = useState(() => {
    const cached = sharedCache.get('note');
    if (cached) return cached;
    const fresh = `Private note for ${principal}`;
    sharedCache.set('note', fresh);
    return fresh;
  });
  return <Typography data-testid="ux-private-note">{note}</Typography>;
}

export function CacheBoundaryScenario() {
  const [principal, setPrincipal] = useState<'A' | 'B'>('A');
  return (
    <Box sx={{ display: 'grid', gap: 2, justifyItems: 'start' }}>
      <Typography data-testid="ux-signed-in">Signed in as principal {principal}</Typography>
      <Button variant="outlined" sx={{ minHeight: 48 }} onClick={() => setPrincipal((p) => (p === 'A' ? 'B' : 'A'))}>
        Switch principal
      </Button>
      <PrincipalCacheBoundary
        context={{ principalId: principal, tenantId: 'tenant-1', schoolId: 'school-1' }}
        clearCaches={() => sharedCache.clear()}
      >
        <PrivateNote principal={principal} />
      </PrincipalCacheBoundary>
    </Box>
  );
}
