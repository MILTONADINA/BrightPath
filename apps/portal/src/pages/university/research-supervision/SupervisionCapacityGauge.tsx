/**
 * Capacity gauge (feature 77 Screen Requirements, View: Supervision; rows
 * FR-018, FR-022, US-77.2). Shows the current versioned programme rule, the
 * supervisor's active load against its capacity, and conflict warnings. Every
 * state has words and an icon, never colour alone. A missing rule or an
 * undecided capacity is shown as pending with no number: the portal never
 * substitutes a default (no five-to-ten). The backend still decides capacity
 * atomically at assignment; this gauge is information, not the check.
 */
import { useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import LinearProgress from '@mui/material/LinearProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import BlockIcon from '@mui/icons-material/Block';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import {
  fetchSupervisionCapacity,
  type ResearchSupervisionCapacityView,
} from '@/lib/api/university/research-supervision-read';
import { parseResearchError } from './research-error.helper';
import { ResearchDeniedNotice, ResearchErrorAlert, ResearchLoadingSkeleton } from './ResearchStates';

export interface SupervisionCapacityGaugeProps {
  projectId: string;
  /** Staff id to gauge; null or omitted = the caller's own gauge. */
  supervisorId?: string | null;
  /** Title shown above the gauge. */
  title?: string;
}

export function supervisionCapacityKey(projectId: string, supervisorId: string | null | undefined) {
  return ['research-supervision', 'capacity', projectId, supervisorId ?? 'self'] as const;
}

function ConflictLine({ view }: { view: ResearchSupervisionCapacityView }) {
  if (view.conflicts.declared_with_student) {
    return (
      <Alert severity="warning" role="alert" icon={<WarningAmberIcon aria-hidden />}>
        <AlertTitle>Conflict declared</AlertTitle>
        This supervisor has declared a conflict of interest with this student. An assignment will be refused; choose another
        supervisor.
      </Alert>
    );
  }
  return (
    <Typography variant="body2" color="text.secondary">
      No declared conflict with this student.
    </Typography>
  );
}

function PendingRule({ view }: { view: ResearchSupervisionCapacityView }) {
  const text =
    view.state === 'RULE_MISSING'
      ? 'This programme has no current supervision rule. No capacity is assumed, and assignments are refused until the programme approves a rule.'
      : `Supervision rule version ${view.rule?.version ?? ''} has no decided capacity. No capacity is assumed, and assignments are refused until it is decided.`;
  return (
    <Alert severity="info" role="status">
      <AlertTitle>{view.state === 'RULE_MISSING' ? 'Pending: no programme rule' : 'Pending: capacity not decided'}</AlertTitle>
      {text} Active assignments: {view.active_count}.
    </Alert>
  );
}

function CapacityBar({ view }: { view: ResearchSupervisionCapacityView }) {
  const capacity = view.rule?.capacity ?? 0;
  const atCapacity = view.state === 'AT_CAPACITY';
  const percent = capacity === 0 ? 100 : Math.min(100, Math.round((view.active_count / capacity) * 100));
  const summary = `${view.active_count} of ${capacity} supervision places used`;
  return (
    <Stack spacing={1}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
        <Typography variant="body2">
          Rule version {view.rule?.version}: {summary}
          {view.remaining !== null ? ` (${view.remaining} remaining)` : ''}.
        </Typography>
        <Chip
          size="small"
          variant="outlined"
          color={atCapacity ? 'error' : 'success'}
          icon={atCapacity ? <BlockIcon aria-hidden /> : <CheckCircleOutlineIcon aria-hidden />}
          label={atCapacity ? 'Capacity reached' : 'Within capacity'}
        />
      </Box>
      <LinearProgress
        variant="determinate"
        value={percent}
        color={atCapacity ? 'error' : 'primary'}
        aria-label={`Supervision capacity: ${summary}`}
        aria-valuetext={`${summary}${atCapacity ? ', capacity reached' : ''}`}
        sx={{ height: 8, borderRadius: 1 }}
      />
      {atCapacity ? (
        <Typography variant="body2">This supervisor has reached their capacity. A new assignment will be refused.</Typography>
      ) : null}
    </Stack>
  );
}

export function SupervisionCapacityGauge({ projectId, supervisorId = null, title = 'Supervision capacity' }: SupervisionCapacityGaugeProps) {
  const query = useQuery({
    queryKey: supervisionCapacityKey(projectId, supervisorId),
    queryFn: () => fetchSupervisionCapacity(projectId, supervisorId),
  });
  const error = query.isError ? parseResearchError(query.error) : null;
  const view = query.data;

  return (
    <Box component="section" aria-label={title} sx={{ py: 1 }}>
      <Typography variant="subtitle2" component="h3" sx={{ mb: 1 }}>
        {title}
      </Typography>
      {query.isLoading ? <ResearchLoadingSkeleton rows={1} label="Loading supervision capacity" /> : null}
      {error && error.kind === 'denied' ? <ResearchDeniedNotice error={error} /> : null}
      {error && error.kind !== 'denied' ? (
        <ResearchErrorAlert error={error} title="Could not load supervision capacity" onRetry={() => void query.refetch()} />
      ) : null}
      {view ? (
        <Stack spacing={1.5}>
          {view.state === 'RULE_MISSING' || view.state === 'CAPACITY_UNDECIDED' ? <PendingRule view={view} /> : <CapacityBar view={view} />}
          <ConflictLine view={view} />
        </Stack>
      ) : null}
    </Box>
  );
}
