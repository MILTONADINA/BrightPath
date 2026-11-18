/**
 * FR-009 / US-90.5 (BP-BLUEPRINT-0583-001): GPA projection viewer. Shows the
 * latest content-addressed projection of one student (digest, rule version,
 * source count, lineage) and a "Recompute" action that publishes the next
 * version from the frozen published results and the rule in force. The same
 * inputs give the same content address (no new version); a changed address
 * supersedes the prior version, which is kept. A concurrent publication
 * answers 409 and the screen asks for a reload, never mixing sources. The
 * mutable cumulative_gpa cache is never read here.
 */
import { useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import {
  useCurrentGpaProjection,
  useCurrentGradingScale,
  usePublishGpaProjection,
  useTranscriptReadiness,
} from '@/hooks/useTranscriptGpaConfig';
import { classifyConfigError, newIntentId, type GpaProjection } from '@/lib/api/transcript-gpa-config';
import { ConfigErrorAlert, ConfigSkeleton, OnlineOnlyNotice } from '../scale/ConfigStates';
import { scaleMaximumPoints } from '../scale/scaleIntervals';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const AUTHORITY_LABELS: Record<string, string> = {
  grading_scale: 'grading scale',
  gpa_rule: 'GPA rule',
  issuer_schema: 'issuer schema',
  fee_schedule: 'fee schedule',
  disclosure_policy: 'disclosure policy',
};

export function projectionOutcome(before: GpaProjection | undefined, after: GpaProjection): string {
  if (before && before.id === after.id) return `Unchanged: the same frozen results and rule give the same content address (version ${after.version_no}).`;
  if (after.supersedes) return `Version ${after.version_no} published; it supersedes the previous version, which is retained.`;
  return `Version ${after.version_no} published.`;
}

function ProjectionTable({ projection, scaleMax }: { projection: GpaProjection; scaleMax: string | null }) {
  const rows: [string, string][] = [
    ['GPA', scaleMax ? `${projection.gpa} (scale maximum ${scaleMax})` : projection.gpa],
    ['Projection version', String(projection.version_no)],
    ['GPA rule version', String(projection.rule_version_no)],
    ['Content address (digest)', projection.content_address],
    ['Frozen source results', String(projection.source_count)],
    ['Credits', projection.total_credits],
    ['Grade points', projection.total_grade_points],
    ['Lineage', projection.supersedes ? `Supersedes projection ${projection.supersedes}` : 'First version for this student'],
    ['Published at', new Date(projection.created_at).toLocaleString()],
  ];
  return (
    <Table size="small" aria-label="GPA projection">
      <TableBody>
        {rows.map(([label, value]) => (
          <TableRow key={label}>
            <TableCell component="th" scope="row" sx={{ fontWeight: 600, width: 240 }}>{label}</TableCell>
            <TableCell sx={label.startsWith('Content') ? { fontFamily: 'monospace', wordBreak: 'break-all' } : undefined}>{value}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export function GpaProjectionViewer() {
  const online = useOnlineStatus();
  const [input, setInput] = useState('');
  const [studentId, setStudentId] = useState<string | null>(null);
  const projection = useCurrentGpaProjection(studentId);
  const publish = usePublishGpaProjection(studentId);
  const readiness = useTranscriptReadiness('gpa', online);
  const scale = useCurrentGradingScale(online);
  const intentRef = useRef<string>(newIntentId());
  const [outcome, setOutcome] = useState<string | null>(null);

  const select = () => {
    if (!UUID.test(input.trim())) return;
    intentRef.current = newIntentId();
    publish.reset();
    setOutcome(null);
    setStudentId(input.trim());
  };

  const readinessData = readiness.data;
  const notReady = readinessData && readinessData.status === 'not_configured' ? readinessData : null;
  const projectionError = projection.error ? classifyConfigError(projection.error) : null;
  const publishError = publish.error ? classifyConfigError(publish.error) : null;
  const canRecompute = online && !!studentId && !notReady && !readiness.isLoading && !publish.isPending;
  const scaleMax = scaleMaximumPoints(scale.data?.spec.bands);

  const recompute = () => {
    if (!canRecompute) return;
    const before = projection.data;
    publish.mutate(intentRef.current, {
      onSuccess: (row) => {
        setOutcome(projectionOutcome(before, row));
        intentRef.current = newIntentId();
      },
    });
  };
  const reload = () => {
    publish.reset();
    intentRef.current = newIntentId();
    void projection.refetch();
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography variant="h6" component="h3">GPA projection</Typography>
      {!online && <OnlineOnlyNotice />}
      {notReady && (
        <Alert severity="info" role="status">
          <AlertTitle>Not configured</AlertTitle>
          GPA cannot be calculated: {notReady.missing.map((m) => AUTHORITY_LABELS[m] ?? m).join(' and ')} not configured.
        </Alert>
      )}
      {!!readiness.error && classifyConfigError(readiness.error).kind === 'denied' && (
        <ConfigErrorAlert error={classifyConfigError(readiness.error)} />
      )}
      <Box component="form" onSubmit={(e) => { e.preventDefault(); select(); }} sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
        <TextField label="Student ID" size="small" value={input} sx={{ minWidth: 360 }}
          error={input !== '' && !UUID.test(input.trim())}
          helperText={input !== '' && !UUID.test(input.trim()) ? 'Enter the student record ID' : ' '}
          onChange={(e) => setInput(e.target.value)} />
        <Button type="submit" variant="outlined" disabled={!UUID.test(input.trim())}>Show projection</Button>
      </Box>

      {studentId && projection.isLoading && <ConfigSkeleton label="Loading the GPA projection" />}
      {studentId && projectionError?.kind === 'not_found' && (
        <Alert severity="info" role="status">No GPA projection published yet for this student.</Alert>
      )}
      {studentId && projectionError && projectionError.kind !== 'not_found' && (
        <ConfigErrorAlert error={projectionError} onRetry={() => void projection.refetch()} onReload={reload} />
      )}
      {projection.data && <ProjectionTable projection={projection.data} scaleMax={scaleMax} />}

      {publishError && <ConfigErrorAlert error={publishError} onReload={reload} onRetry={recompute} />}
      {outcome && <Alert severity="success" role="status">{outcome}</Alert>}
      {studentId && (
        <Box>
          <Button variant="contained" onClick={recompute} disabled={!canRecompute}>
            {publish.isPending ? 'Recomputing...' : 'Recompute'}
          </Button>
        </Box>
      )}
    </Box>
  );
}
