/**
 * US-64.3 / FR-008 grader attempt table. Rows come from the scoped, paginated journey
 * attempt list (GET /assignments/:id/attempts): attempt number, assignment version,
 * outcome, lateness fact, file states and the latest result version. Learners appear by
 * display name only. Marking and history address the journey attempt id.
 * US-64.4: optional "Lateness" (facts + typed review) and "Extend" (extension grant)
 * actions are shown only when the caller mounts them.
 */
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import GradeIcon from '@mui/icons-material/Grade';
import HistoryIcon from '@mui/icons-material/History';
import ScheduleIcon from '@mui/icons-material/Schedule';
import MoreTimeIcon from '@mui/icons-material/MoreTime';
import type { JourneyGraderAttempt } from '@/hooks/queries/useLmsAssignmentJourney';
import { FileStateChip, JourneyStatusChip, LatenessChip } from './JourneyChips';
import { type JourneyLabel, labelFor } from './journeyLabels';

/** FR-006 attempt outcomes; only COMMITTED reads as submitted. */
const OUTCOME_LABELS: Record<string, JourneyLabel> = {
  COMMITTED: { label: 'Submitted', tone: 'success', icon: 'check', description: 'The server committed this attempt.' },
  REJECTED: { label: 'Rejected', tone: 'error', icon: 'block', description: 'The server refused this attempt.' },
  PENDING: { label: 'Pending', tone: 'info', icon: 'pending', description: 'The attempt has not committed yet. It is not submitted.' },
  CONFLICTED: { label: 'Conflicted', tone: 'warning', icon: 'error', description: 'The attempt conflicted with another. It is not submitted.' },
  INDETERMINATE: { label: 'Outcome unknown', tone: 'warning', icon: 'help', description: 'The commit outcome is not known yet. It is not submitted.' },
};

export function learnerLabel(row: JourneyGraderAttempt): string {
  return row.learner.displayName ?? 'Learner';
}

interface GraderAttemptTableProps {
  rows: JourneyGraderAttempt[];
  onMark: (row: JourneyGraderAttempt) => void;
  onHistory: (row: JourneyGraderAttempt) => void;
  /** US-64.4: open the lateness facts panel for this attempt. */
  onLateness?: (row: JourneyGraderAttempt) => void;
  /** US-64.4: grant an extension fact for this learner. */
  onExtend?: (row: JourneyGraderAttempt) => void;
}

export function GraderAttemptTable({ rows, onMark, onHistory, onLateness, onExtend }: GraderAttemptTableProps) {
  return (
    <Table aria-label="Submissions">
      <TableHead>
        <TableRow>
          <TableCell>Learner</TableCell>
          <TableCell>Attempt</TableCell>
          <TableCell>Outcome</TableCell>
          <TableCell>Received</TableCell>
          <TableCell>Lateness</TableCell>
          <TableCell>Files</TableCell>
          <TableCell>Result</TableCell>
          <TableCell align="right">Actions</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {rows.map((row) => {
          const name = learnerLabel(row);
          return (
            <TableRow key={row.attemptId}>
              <TableCell sx={{ fontWeight: 500 }}>{name}</TableCell>
              <TableCell>
                #{row.attemptNo}
                {row.versionNo !== null ? ` · version ${row.versionNo}` : ''}
              </TableCell>
              <TableCell>
                <JourneyStatusChip label={labelFor(OUTCOME_LABELS, row.outcome)} prefix="Outcome" />
              </TableCell>
              <TableCell>{new Date(row.receiptAt).toLocaleString()}</TableCell>
              <TableCell><LatenessChip lateness={row.lateness} /></TableCell>
              <TableCell>
                <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
                  {row.files.length > 0 ? row.files.map((f) => <FileStateChip key={f.fileId} state={f.state} />) : '—'}
                </Stack>
              </TableCell>
              <TableCell>{row.latestResultVersion !== null ? `Version ${row.latestResultVersion}` : 'Not marked'}</TableCell>
              <TableCell align="right">
                <Button size="small" startIcon={<GradeIcon aria-hidden />} onClick={() => onMark(row)} aria-label={`Mark ${name}`}>
                  Mark
                </Button>
                <Button
                  size="small"
                  startIcon={<HistoryIcon aria-hidden />}
                  disabled={row.latestResultId === null}
                  onClick={() => onHistory(row)}
                  aria-label={`Result history for ${name}`}
                >
                  History
                </Button>
                {onLateness && (
                  <Button size="small" startIcon={<ScheduleIcon aria-hidden />} onClick={() => onLateness(row)} aria-label={`Lateness facts for ${name}`}>
                    Lateness
                  </Button>
                )}
                {onExtend && (
                  <Button size="small" startIcon={<MoreTimeIcon aria-hidden />} onClick={() => onExtend(row)} aria-label={`Grant extension for ${name}`}>
                    Extend
                  </Button>
                )}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
