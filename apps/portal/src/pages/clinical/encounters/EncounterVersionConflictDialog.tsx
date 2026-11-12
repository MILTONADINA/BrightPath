/**
 * Version-conflict dialog (Feature 07, Failure Modes: "Concurrent encounter
 * correction -> conflict dialog with both versions; author re-bases
 * deliberately"). Nothing is merged automatically: the author sees their
 * unsaved change next to the current version and chooses.
 */

import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { CLINICAL_ERROR_COPY } from '@/lib/clinical/clinical-errors';
import { UNKNOWN } from '@/lib/clinical/clinical-unknown-state';

export interface ConflictRow {
  label: string;
  mine: string;
  current: string;
}

interface Props {
  open: boolean;
  rows: ConflictRow[];
  currentVersion: number | null | undefined;
  readVersion: number;
  reloading: boolean;
  onRebase: () => void;
  onDiscard: () => void;
}

export default function EncounterVersionConflictDialog({
  open,
  rows,
  currentVersion,
  readVersion,
  reloading,
  onRebase,
  onDiscard,
}: Props) {
  return (
    <Dialog
      open={open}
      onClose={onDiscard}
      fullWidth
      maxWidth="md"
      aria-labelledby="encounter-conflict-title"
      aria-describedby="encounter-conflict-description"
    >
      <DialogTitle id="encounter-conflict-title">This visit changed</DialogTitle>
      <DialogContent>
        <DialogContentText id="encounter-conflict-description" role="alert">
          {CLINICAL_ERROR_COPY.version_conflict} You read version {readVersion}; the current
          version is {currentVersion ?? UNKNOWN}. Your change was not saved.
        </DialogContentText>
        <Box
          sx={{
            mt: 2,
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
            gap: 2,
          }}
        >
          <Paper variant="outlined" sx={{ p: 2 }} aria-label="Your unsaved change">
            <Typography variant="h6" component="h3">
              Your unsaved change
            </Typography>
            {rows.map((row) => (
              <Box key={`mine-${row.label}`} sx={{ mt: 1 }}>
                <Typography variant="subtitle2">{row.label}</Typography>
                <Typography sx={{ overflowWrap: 'anywhere' }}>{row.mine}</Typography>
              </Box>
            ))}
          </Paper>
          <Paper variant="outlined" sx={{ p: 2 }} aria-label="Current version">
            <Typography variant="h6" component="h3">
              Current version {currentVersion ?? UNKNOWN}
            </Typography>
            {reloading ? (
              <Typography role="status" sx={{ mt: 1 }}>
                Loading the current version…
              </Typography>
            ) : (
              rows.map((row) => (
                <Box key={`current-${row.label}`} sx={{ mt: 1 }}>
                  <Typography variant="subtitle2">{row.label}</Typography>
                  <Typography sx={{ overflowWrap: 'anywhere' }}>{row.current}</Typography>
                </Box>
              ))
            )}
          </Paper>
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onDiscard} sx={{ minHeight: 48 }}>
          Discard my change
        </Button>
        <Button
          variant="contained"
          onClick={onRebase}
          disabled={reloading}
          sx={{ minHeight: 48 }}
        >
          Edit again on the current version
        </Button>
      </DialogActions>
    </Dialog>
  );
}
