/**
 * US-87.10 mark entry: binds grader (from the session), rubric and examined
 * version. The backend issues the script pseudonym; the list shows only that.
 */
import { useState, type FormEvent } from 'react';
import { Box, Button, Stack, TextField, Typography } from '@mui/material';
import {
  enterTertiaryExamMark,
  type TertiaryExamApiError,
  type TertiaryExamMarkEntry,
} from '@/lib/api/tertiary-exams-results';
import { asExamError, useExamIntent } from './ExamScreenStates.helpers';
import { isUuid, isValidMark } from './results-state';

interface Props {
  onEntered: (entry: TertiaryExamMarkEntry) => void;
  onAddressed: (markId: string) => void;
  onError: (error: TertiaryExamApiError) => void;
}

export function ResultsMarkEntryForm({ onEntered, onAddressed, onError }: Props) {
  const { intentId, renew } = useExamIntent();
  const [registrationId, setRegistrationId] = useState('');
  const [mark, setMark] = useState('');
  const [rubricRef, setRubricRef] = useState('');
  const [versionRef, setVersionRef] = useState('');
  const [lookupId, setLookupId] = useState('');
  const [busy, setBusy] = useState(false);

  const markInvalid = mark !== '' && !isValidMark(mark);
  const canSubmit =
    isUuid(registrationId) && isValidMark(mark) && rubricRef.trim() !== '' && versionRef.trim() !== '';

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!canSubmit || busy) return;
    setBusy(true);
    try {
      const entry = await enterTertiaryExamMark(intentId, {
        registration_id: registrationId.trim(),
        mark: mark.trim(),
        rubric_ref: rubricRef.trim(),
        examined_version_ref: versionRef.trim(),
      });
      onEntered(entry);
      renew();
      setRegistrationId('');
      setMark('');
    } catch (e) {
      onError(asExamError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Stack spacing={2}>
      <Box component="form" onSubmit={(event) => { void submit(event); }} aria-label="Enter a mark">
        <Typography variant="subtitle1" component="h3" gutterBottom>
          Enter a mark
        </Typography>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
          <TextField
            label="Registration id"
            value={registrationId}
            onChange={(e) => setRegistrationId(e.target.value)}
            required
            size="small"
          />
          <TextField
            label="Mark (0 to 100)"
            value={mark}
            onChange={(e) => setMark(e.target.value)}
            error={markInvalid}
            helperText={markInvalid ? 'Use 0 to 100 with at most two decimal places' : ' '}
            inputProps={{ inputMode: 'decimal' }}
            required
            size="small"
          />
          <TextField label="Rubric reference" value={rubricRef} onChange={(e) => setRubricRef(e.target.value)} required size="small" />
          <TextField
            label="Examined version reference"
            value={versionRef}
            onChange={(e) => setVersionRef(e.target.value)}
            required
            size="small"
          />
          <Button type="submit" variant="contained" disabled={!canSubmit || busy}>
            {busy ? 'Saving…' : 'Save mark'}
          </Button>
        </Stack>
      </Box>
      <Box
        component="form"
        aria-label="Open an existing mark"
        onSubmit={(e) => {
          e.preventDefault();
          if (isUuid(lookupId)) {
            onAddressed(lookupId.trim());
            setLookupId('');
          }
        }}
      >
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems="flex-start">
          <TextField
            label="Existing mark id"
            value={lookupId}
            onChange={(e) => setLookupId(e.target.value)}
            helperText="Moderators and the board open a mark by its id"
            size="small"
          />
          <Button type="submit" variant="outlined" disabled={!isUuid(lookupId)}>
            Open mark
          </Button>
        </Stack>
      </Box>
    </Stack>
  );
}
