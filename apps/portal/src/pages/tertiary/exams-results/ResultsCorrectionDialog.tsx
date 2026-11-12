/**
 * US-87.10 correction flow. A published result is never edited; a correction
 * supersedes it with a moderated, board-approved replacement mark and must
 * name the exact transcript and GPA source it affects.
 */
import { useState } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Stack,
  TextField,
} from '@mui/material';
import {
  correctTertiaryExamResult,
  type TertiaryExamApiError,
  type TertiaryExamResultVersion,
} from '@/lib/api/tertiary-exams-results';
import { ExamErrorAlert } from './ExamScreenStates';
import { ResultsIntentButton } from './ResultsIntentButton';
import { isUuid } from './results-state';

interface Props {
  open: boolean;
  versionId: string;
  onClose: () => void;
  onCorrected: (version: TertiaryExamResultVersion) => void;
}

export function ResultsCorrectionDialog({ open, versionId, onClose, onCorrected }: Props) {
  const [markId, setMarkId] = useState('');
  const [reason, setReason] = useState('');
  const [transcriptRef, setTranscriptRef] = useState('');
  const [gpaRef, setGpaRef] = useState('');
  const [error, setError] = useState<TertiaryExamApiError | null>(null);

  const ready =
    isUuid(markId) &&
    reason.trim().length > 0 &&
    reason.length <= 500 &&
    transcriptRef.trim().length > 0 &&
    gpaRef.trim().length > 0;

  return (
    <Dialog open={open} onClose={onClose} aria-labelledby="exam-correction-title" fullWidth maxWidth="sm">
      <DialogTitle id="exam-correction-title">Correct a published result</DialogTitle>
      <DialogContent>
        <DialogContentText sx={{ mb: 2 }}>
          The published result stays on record. The correction becomes a new version that links the
          exact transcript and GPA source it changes. The replacement mark must already be moderated
          and approved by the board.
        </DialogContentText>
        <Stack spacing={2}>
          <TextField label="Replacement mark id" value={markId} onChange={(e) => setMarkId(e.target.value)} required size="small" />
          <TextField
            label="Reason for correction"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            inputProps={{ maxLength: 500 }}
            multiline
            minRows={2}
            required
            size="small"
          />
          <TextField
            label="Transcript source reference"
            value={transcriptRef}
            onChange={(e) => setTranscriptRef(e.target.value)}
            inputProps={{ maxLength: 200 }}
            required
            size="small"
          />
          <TextField
            label="GPA source reference"
            value={gpaRef}
            onChange={(e) => setGpaRef(e.target.value)}
            inputProps={{ maxLength: 200 }}
            required
            size="small"
          />
          {error && <ExamErrorAlert error={error} />}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <ResultsIntentButton
          variant="contained"
          disabled={!ready}
          busyLabel="Recording…"
          run={(intentId) =>
            correctTertiaryExamResult(intentId, versionId, {
              mark_id: markId.trim(),
              correction_reason: reason.trim(),
              transcript_source_ref: transcriptRef.trim(),
              gpa_source_ref: gpaRef.trim(),
            })
          }
          onDone={(version) => {
            setError(null);
            onCorrected(version);
            onClose();
          }}
          onError={setError}
        >
          Record correction
        </ResultsIntentButton>
      </DialogActions>
    </Dialog>
  );
}
