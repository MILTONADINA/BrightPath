/**
 * Stale-roster conflict view (US-06.4, FR-004): both versions are shown side
 * by side with author and time, and the server keeps both. The user chooses
 * explicitly: discard their marks, or apply them on top of the current
 * version as a new attempt. Nothing is merged silently.
 */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type { RollCallEntry, RollCallStatus, RollCallSubmissionVersion } from '@/lib/api/boarding/roll-calls';
import { formatObservedAt, msg, shortRef } from './custody-messages';
import { RollCallStatusChip } from './CustodyStatusChips';

export function RollCallConflictView({
  currentVersion,
  currentEntries,
  myBaseVersion,
  myMarks,
  kept,
  labelOf,
  onUseCurrent,
  onResubmit,
  disabled,
}: {
  currentVersion: number;
  currentEntries: RollCallEntry[];
  myBaseVersion: number;
  myMarks: Map<string, RollCallStatus>;
  kept: RollCallSubmissionVersion[];
  labelOf: (learnerId: string) => string;
  onUseCurrent: () => void;
  onResubmit: () => void;
  disabled: boolean;
}) {
  const changed = currentEntries.filter((entry) => myMarks.has(entry.learner_id));
  return (
    <Box component="section" aria-labelledby="roll-conflict-title" data-testid="roll-call-conflict">
      <Alert severity="warning" role="alert" sx={{ mb: 2 }}>
        <span id="roll-conflict-title">{msg('rollCall.stale')}</span>
      </Alert>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
        <Paper variant="outlined" sx={{ p: 2 }} aria-label={msg('rollCall.conflictCurrent', { version: currentVersion })}>
          <Typography variant="subtitle1" component="h3">
            {msg('rollCall.conflictCurrent', { version: currentVersion })}
          </Typography>
          <Stack component="ul" spacing={1} sx={{ listStyle: 'none', p: 0 }}>
            {changed.map((entry) => (
              <li key={entry.learner_id}>
                <Typography sx={{ overflowWrap: 'anywhere' }}>{labelOf(entry.learner_id)}</Typography>
                <RollCallStatusChip status={entry.status} />
                {entry.marked_by ? (
                  <Typography variant="caption" component="p">
                    {msg('rollCall.markedBy', {
                      author: msg('staff.reference', { ref: shortRef(entry.marked_by) }),
                      time: formatObservedAt(entry.marked_at),
                    })}
                  </Typography>
                ) : null}
              </li>
            ))}
          </Stack>
        </Paper>
        <Paper variant="outlined" sx={{ p: 2 }} aria-label={msg('rollCall.conflictMine', { version: myBaseVersion })}>
          <Typography variant="subtitle1" component="h3">
            {msg('rollCall.conflictMine', { version: myBaseVersion })}
          </Typography>
          <Stack component="ul" spacing={1} sx={{ listStyle: 'none', p: 0 }}>
            {[...myMarks.entries()].map(([learnerId, status]) => (
              <li key={learnerId}>
                <Typography sx={{ overflowWrap: 'anywhere' }}>{labelOf(learnerId)}</Typography>
                <RollCallStatusChip status={status} />
              </li>
            ))}
          </Stack>
        </Paper>
      </Box>
      {kept.length > 0 ? (
        <Box sx={{ mt: 2 }}>
          <Typography variant="subtitle2" component="h3">
            {msg('rollCall.conflictKept')}
          </Typography>
          <Stack component="ul" spacing={0.5} sx={{ paddingInlineStart: 2 }}>
            {kept.map((submission) => (
              <Typography component="li" variant="body2" key={submission.id}>
                {msg('rollCall.conflictBy', {
                  author: msg('staff.reference', { ref: shortRef(submission.submitted_by) }),
                  time: formatObservedAt(submission.submitted_at),
                })}{' '}
                · {msg('rollCall.version', { version: submission.base_version ?? '—' })}
              </Typography>
            ))}
          </Stack>
        </Box>
      ) : null}
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mt: 2 }}>
        <Button variant="outlined" onClick={onUseCurrent} disabled={disabled} sx={{ minHeight: 48 }}>
          {msg('rollCall.useCurrent')}
        </Button>
        <Button variant="contained" onClick={onResubmit} disabled={disabled} sx={{ minHeight: 48 }}>
          {msg('rollCall.resubmit')}
        </Button>
      </Stack>
    </Box>
  );
}
