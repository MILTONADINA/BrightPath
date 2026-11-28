/**
 * FR-006 record a lost or damaged copy (POST /library/losses). The copy and its
 * custody version come from the loaded copy list; a changed copy answers 409.
 */
import { useState, type FormEvent } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useLibraryIntent } from '@/hooks/useLibraryIntent';
import { useRecordLibraryLoss } from '@/hooks/useLibraryLossDamage';
import type { LibraryCopy } from '@/lib/api/library/copies-licences';
import type { LibraryLossFact, LibraryLossKind } from '@/lib/api/library/losses';
import { classifyLibraryError } from '@/lib/api/library/library-request';
import { isReference } from './DeskBorrowerFields.helpers';
import { LibraryFailureMessage } from './LibraryViewStates';
import { LIBRARY_TARGET_SX, LIBRARY_WRAP_SX } from './LibraryViewStates.helpers';

export function LossRecordPanel(props: { copies: LibraryCopy[]; onFact: (fact: LibraryLossFact) => void }) {
  const online = useOnlineStatus();
  const intent = useLibraryIntent();
  const mutation = useRecordLibraryLoss();
  const [copyId, setCopyId] = useState('');
  const [kind, setKind] = useState<LibraryLossKind>('damaged');
  const [loanId, setLoanId] = useState('');
  const [note, setNote] = useState('');
  const copy = props.copies.find((c) => c.id === copyId) ?? null;
  const failure = mutation.error ? classifyLibraryError(mutation.error, online) : null;
  const loanOk = loanId.trim() === '' || isReference(loanId);
  const ready = copy !== null && loanOk;

  const edit = (set: (value: string) => void) => (value: string) => {
    intent.renew();
    mutation.reset();
    set(value);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!copy || !ready) return;
    mutation.mutate(
      {
        input: {
          copy_id: copy.id,
          kind,
          expected_version: copy.custody_version,
          loan_id: loanId.trim() || undefined,
          note: note.trim() || undefined,
        },
        intentId: intent.take(),
      },
      {
        onSuccess: (fact) => {
          intent.renew();
          props.onFact(fact);
        },
      },
    );
  };

  return (
    <Box component="section" aria-labelledby="loss-record-heading" sx={{ display: 'grid', gap: 2 }}>
      <Typography id="loss-record-heading" component="h2" variant="h6">
        Record a lost or damaged copy
      </Typography>
      <Stack component="form" spacing={2} onSubmit={submit} noValidate>
        <TextField
          select
          label="Copy"
          value={copyId}
          onChange={(e) => edit(setCopyId)(e.target.value)}
          helperText={props.copies.length === 0 ? 'No copies on this screen can be recorded.' : undefined}
        >
          {props.copies.map((c) => (
            <MenuItem key={c.id} value={c.id} sx={LIBRARY_WRAP_SX}>
              {c.copy_identifier}
            </MenuItem>
          ))}
        </TextField>
        <TextField select label="Finding" value={kind} onChange={(e) => edit((v) => setKind(v as LibraryLossKind))(e.target.value)}>
          <MenuItem value="damaged">Damaged</MenuItem>
          <MenuItem value="lost">Lost</MenuItem>
        </TextField>
        <TextField
          label="Loan reference (optional)"
          value={loanId}
          onChange={(e) => edit(setLoanId)(e.target.value)}
          error={!loanOk}
          helperText={loanOk ? 'Only if the copy was on loan.' : 'Enter the full loan reference, or leave it empty.'}
        />
        <TextField
          label="Note (optional)"
          value={note}
          onChange={(e) => edit(setNote)(e.target.value)}
          inputProps={{ maxLength: 500 }}
          multiline
          minRows={2}
        />
        <Button type="submit" variant="contained" sx={{ ...LIBRARY_TARGET_SX, alignSelf: 'flex-start' }} disabled={!online || !ready || mutation.isPending}>
          {mutation.isPending ? 'Recording' : 'Record'}
        </Button>
      </Stack>
      {failure && (
        <LibraryFailureMessage
          failure={failure}
          copy={{
            conflict: 'This copy changed or is not available to record. Reload the list and try again.',
            notFound: 'We could not find that copy or loan in your school. Check them and try again.',
          }}
        />
      )}
    </Box>
  );
}
