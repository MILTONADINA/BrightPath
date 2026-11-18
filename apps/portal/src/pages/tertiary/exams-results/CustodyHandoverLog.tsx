/**
 * US-87.9 handover log with gap flags. A recorded custody gap is preserved
 * (attributable from/to actors and reason) for authorised reconciliation; it
 * is never silently closed. The backend has no handover-log read yet, so the
 * log lists gaps recorded in this session only.
 */
import { useState } from 'react';
import {
  Alert,
  Box,
  Chip,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import ReportProblemIcon from '@mui/icons-material/ReportProblem';
import {
  recordTertiaryCustodyGap,
  TERTIARY_HANDOVER_KINDS,
  type TertiaryCustodyGap,
  type TertiaryExamApiError,
  type TertiaryHandoverKind,
} from '@/lib/api/tertiary-exams-results';
import { ExamEmptyState, ExamErrorAlert } from './ExamScreenStates';
import { ResultsIntentButton } from './ResultsIntentButton';
import { isUuid } from './results-state';

const HANDOVER_LABEL: Record<TertiaryHandoverKind, string> = {
  paper: 'Paper scripts',
  digital: 'Digital scripts',
};

export function CustodyHandoverLog() {
  const [gaps, setGaps] = useState<TertiaryCustodyGap[]>([]);
  const [timetableId, setTimetableId] = useState('');
  const [kind, setKind] = useState<TertiaryHandoverKind>('paper');
  const [fromActor, setFromActor] = useState('');
  const [toActor, setToActor] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<TertiaryExamApiError | null>(null);

  const ready = isUuid(timetableId) && fromActor.trim() !== '' && toActor.trim() !== '' && reason.trim() !== '';

  return (
    <Stack spacing={2}>
      <Alert severity="info">
        Paper and digital handovers are logged separately. Paper custody never stands in for a digital
        or take-home assessment.
      </Alert>
      <Box component="form" aria-label="Record a custody gap" onSubmit={(e) => e.preventDefault()}>
        <Typography variant="subtitle1" component="h3" gutterBottom>
          Record a custody gap
        </Typography>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems="flex-start">
          <TextField label="Exam slot id" value={timetableId} onChange={(e) => setTimetableId(e.target.value)} required size="small" />
          <TextField select label="Handover" value={kind} onChange={(e) => setKind(e.target.value as TertiaryHandoverKind)} size="small" sx={{ minWidth: 160 }}>
            {TERTIARY_HANDOVER_KINDS.map((k) => (
              <MenuItem key={k} value={k}>
                {HANDOVER_LABEL[k]}
              </MenuItem>
            ))}
          </TextField>
          <TextField label="Handed over by" value={fromActor} onChange={(e) => setFromActor(e.target.value)} inputProps={{ maxLength: 120 }} required size="small" />
          <TextField label="Received by" value={toActor} onChange={(e) => setToActor(e.target.value)} inputProps={{ maxLength: 120 }} required size="small" />
          <TextField label="What is missing" value={reason} onChange={(e) => setReason(e.target.value)} inputProps={{ maxLength: 500 }} required size="small" />
          <ResultsIntentButton
            variant="contained"
            disabled={!ready}
            busyLabel="Recording…"
            run={(intentId) =>
              recordTertiaryCustodyGap(intentId, timetableId.trim(), {
                handover_kind: kind,
                gap_from_actor: fromActor.trim(),
                gap_to_actor: toActor.trim(),
                gap_reason: reason.trim(),
              })
            }
            onDone={(gap) => {
              setError(null);
              setGaps((g) => [gap, ...g]);
              setReason('');
            }}
            onError={setError}
          >
            Record gap
          </ResultsIntentButton>
        </Stack>
      </Box>
      {error && <ExamErrorAlert error={error} />}
      <Box component="section" aria-label="Handover log">
        <Typography variant="subtitle1" component="h3">
          Handover log
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          Shows gaps recorded in this session.
        </Typography>
        {gaps.length === 0 ? (
          <ExamEmptyState message="No custody gaps recorded in this session." />
        ) : (
          <Table size="small" aria-label="Custody gaps">
            <TableHead>
              <TableRow>
                <TableCell>Flag</TableCell>
                <TableCell>Handover</TableCell>
                <TableCell>Handed over by</TableCell>
                <TableCell>Received by</TableCell>
                <TableCell>Reason</TableCell>
                <TableCell>Recorded</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {gaps.map((g) => (
                <TableRow key={g.id}>
                  <TableCell>
                    <Chip icon={<ReportProblemIcon />} label="Custody gap" size="small" variant="outlined" />
                  </TableCell>
                  <TableCell>{HANDOVER_LABEL[g.handover_kind] ?? g.handover_kind}</TableCell>
                  <TableCell>{g.gap_from_actor}</TableCell>
                  <TableCell>{g.gap_to_actor}</TableCell>
                  <TableCell>{g.gap_reason}</TableCell>
                  <TableCell>{new Date(g.created_at).toLocaleString()}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Box>
    </Stack>
  );
}
