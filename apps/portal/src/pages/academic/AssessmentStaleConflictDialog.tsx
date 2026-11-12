/**
 * Stale-base conflict dialog (US-02.2, FR-005). Shows the retained authored intent beside the
 * current authorized version the backend returned. Nothing was saved; the author chooses to
 * start again from the current version. Values are shown exactly as sent (decimal strings).
 */
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { exactOrNotEntered, type StaleConflict } from './assessment-definition-draft';

const SHOWN_FIELDS: Array<[string, string]> = [
  ['version', 'Version'],
  ['base_version', 'Based on version'],
  ['policy_version_id', 'Grading policy version id'],
  ['max_score', 'Maximum score'],
  ['unit', 'Unit'],
  ['weight', 'Weight (percentage points)'],
  ['assessment_date', 'Assessment date'],
];

function Column({ title, values }: { title: string; values: Record<string, unknown> }) {
  return (
    <Stack spacing={0.5} sx={{ flex: 1, minWidth: 0 }}>
      <Typography variant="subtitle2" component="h3">
        {title}
      </Typography>
      {SHOWN_FIELDS.filter(([key]) => key in values).map(([key, label]) => (
        <Typography key={key} variant="body2" sx={{ overflowWrap: 'anywhere' }}>
          {label}: {exactOrNotEntered(values[key] == null ? null : String(values[key]))}
        </Typography>
      ))}
    </Stack>
  );
}

interface Props {
  conflict: StaleConflict | null;
  onStartAgain: () => void;
  onClose: () => void;
}

export default function AssessmentStaleConflictDialog({ conflict, onStartAgain, onClose }: Props) {
  const current =
    conflict?.current && typeof conflict.current.value === 'object' && conflict.current.value
      ? (conflict.current.value as Record<string, unknown>)
      : null;
  return (
    <Dialog open={conflict !== null} onClose={onClose} aria-labelledby="stale-conflict-title">
      <DialogTitle id="stale-conflict-title">
        {conflict?.code === 'POLICY_STALE'
          ? 'The grading policy changed since you opened this'
          : 'This assessment changed since you opened it'}
      </DialogTitle>
      <DialogContent>
        <DialogContentText>Nothing was saved. Your change is shown beside the current version.</DialogContentText>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={3} sx={{ mt: 2 }}>
          <Column title="Your change" values={conflict?.authored ?? {}} />
          {current ? (
            <Column title="Current version" values={current} />
          ) : (
            <Typography variant="body2">No current version is available.</Typography>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
        <Button variant="contained" onClick={onStartAgain}>
          Start again from the current version
        </Button>
      </DialogActions>
    </Dialog>
  );
}
