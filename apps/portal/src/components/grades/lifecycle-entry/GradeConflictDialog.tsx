/**
 * Conflict on GRADE.VERSION.STALE_BASE / GRADE.SCALE.CHANGED (FR-004, FR-006):
 * shows BOTH the teacher's authored intent and the current server version.
 * Nothing is overwritten until the teacher chooses; a scale change is never
 * rounded or defaulted.
 */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Typography from '@mui/material/Typography';
import { GRADE_ERROR } from '@/lib/api/academic-publication/grade-drafts';
import { NOT_ENTERED_LABEL, displayScore, gradeStateLabel } from './grade-entry-model';
import type { DraftConflict } from './use-grade-draft-cells';

export interface GradeConflictDialogProps {
  conflict: DraftConflict | null;
  learnerLabel: string;
  onKeepMine: () => void;
  onTakeServer: () => void;
}

function Side({ title, rows, testId }: { title: string; rows: [string, string][]; testId: string }) {
  return (
    <Box data-testid={testId} sx={{ flex: 1, minWidth: 220, border: 1, borderColor: 'divider', borderRadius: 1, p: 2 }}>
      <Typography variant="subtitle2" component="h3" sx={{ mb: 1 }}>{title}</Typography>
      {rows.map(([label, value]) => (
        <Typography key={label} variant="body2">
          <Box component="span" sx={{ color: 'text.secondary' }}>{label}: </Box>
          {value}
        </Typography>
      ))}
    </Box>
  );
}

export function GradeConflictDialog({ conflict, learnerLabel, onKeepMine, onTakeServer }: GradeConflictDialogProps) {
  if (!conflict) return null;
  const scaleChanged = conflict.code === GRADE_ERROR.SCALE_CHANGED;
  const current = conflict.current;
  return (
    <Dialog open aria-labelledby="grade-conflict-title" maxWidth="md" fullWidth>
      <DialogTitle id="grade-conflict-title">
        {scaleChanged ? 'The assessment scale changed' : 'This grade changed since you loaded it'}
      </DialogTitle>
      <DialogContent>
        <Typography variant="body2" sx={{ mb: 2 }}>
          {learnerLabel}: your draft was not saved. Both versions are kept; choose how to continue.
          {scaleChanged ? ' Your score is never rounded or converted to the new scale.' : ''}
        </Typography>
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
          <Side
            testId="conflict-authored"
            title="Your authored draft"
            rows={[
              ['Score', conflict.authored.value ?? NOT_ENTERED_LABEL],
              ['Out of', conflict.authored.draftedMax],
              ['Based on version', conflict.authored.baseVersion === null ? 'none (first draft)' : String(conflict.authored.baseVersion)],
            ]}
          />
          <Side
            testId="conflict-current"
            title="Current server version"
            rows={
              current
                ? [
                    ['Score', displayScore(current)],
                    ['Out of', current.max_value],
                    ['Version', String(current.version)],
                    ['State', gradeStateLabel(current)],
                  ]
                : [['Current version', 'Could not be loaded; reload the page before continuing']]
            }
          />
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onTakeServer}>Discard my draft</Button>
        <Button variant="contained" onClick={onKeepMine} disabled={!current && !scaleChanged}>
          {scaleChanged ? 'Reload the scale and keep my entry' : 'Keep my entry on the current version'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
