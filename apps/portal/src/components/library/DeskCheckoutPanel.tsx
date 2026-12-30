/**
 * FR-006 desk checkout (POST /library/loans). The copy is chosen from the copy
 * list the desk loaded, so the custody version sent is the one the librarian
 * saw; a copy taken meanwhile answers 409 and the desk says so plainly.
 * A copy not among the loaded ones can be found by its identifier
 * (DeskCopyLookup); the looked-up copy joins the choices with its own version.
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
import { useCommitLibraryLoan } from '@/hooks/useLibraryCirculationDesk';
import type { LibraryCopy } from '@/lib/api/library/copies-licences';
import type { LibraryBorrowerInput } from '@/lib/api/library/circulation-desk';
import { classifyLibraryError, formatLibraryDate } from '@/lib/api/library/library-request';
import { DeskBorrowerFields } from './DeskBorrowerFields';
import { EMPTY_BORROWER, isReference } from './DeskBorrowerFields.helpers';
import { DeskCopyLookup } from './DeskCopyLookup';
import { LibraryFailureMessage, LibraryOutcome } from './LibraryViewStates';
import { LIBRARY_TARGET_SX, LIBRARY_WRAP_SX } from './LibraryViewStates.helpers';

export const DESK_CONFLICT_TEXT =
  'This copy was just taken by someone else. We kept your request so a librarian can help.';

export function DeskCheckoutPanel(props: { copies: LibraryCopy[] }) {
  const online = useOnlineStatus();
  const intent = useLibraryIntent();
  const mutation = useCommitLibraryLoan();
  const [copyId, setCopyId] = useState('');
  const [borrower, setBorrower] = useState<LibraryBorrowerInput>(EMPTY_BORROWER);
  const [due, setDue] = useState('');
  const [found, setFound] = useState<LibraryCopy | null>(null);
  const [unlendable, setUnlendable] = useState<string | null>(null);
  const copies = found && !props.copies.some((c) => c.id === found.id) ? [found, ...props.copies] : props.copies;
  const copy = copies.find((c) => c.id === copyId) ?? null;
  const failure = mutation.error ? classifyLibraryError(mutation.error, online) : null;
  const ready = copy !== null && isReference(borrower.borrower_id) && /^\d{4}-\d{2}-\d{2}$/.test(due);

  const changed = () => {
    intent.renew();
    mutation.reset();
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!copy || !ready) return;
    mutation.mutate(
      {
        input: { ...borrower, borrower_id: borrower.borrower_id.trim(), copy_id: copy.id, due_date: due, expected_version: copy.custody_version },
        intentId: intent.take(),
      },
      { onSuccess: () => intent.renew() },
    );
  };

  return (
    <Box component="section" aria-labelledby="desk-checkout-heading" sx={{ display: 'grid', gap: 2 }}>
      <Typography id="desk-checkout-heading" component="h2" variant="h6">
        Check out
      </Typography>
      <DeskCopyLookup
        onFound={({ copy: hit }) => {
          setUnlendable(hit && hit.status !== 'available' ? hit.copy_identifier : null);
          if (!hit || hit.status !== 'available') return;
          changed();
          setFound(hit);
          setCopyId(hit.id);
        }}
      />
      {unlendable && (
        <LibraryOutcome tone="replay" title="Not available to lend">
          {`Copy ${unlendable} is not in circulation, so it cannot be checked out.`}
        </LibraryOutcome>
      )}
      <Stack component="form" spacing={2} onSubmit={submit} noValidate>
        <TextField
          select
          label="Copy"
          value={copyId}
          onChange={(e) => {
            changed();
            setCopyId(e.target.value);
          }}
          helperText={copies.length === 0 ? 'No copies are available to lend on this screen.' : undefined}
        >
          {copies.map((c) => (
            <MenuItem key={c.id} value={c.id} sx={LIBRARY_WRAP_SX}>
              {c.copy_identifier}
            </MenuItem>
          ))}
        </TextField>
        <DeskBorrowerFields
          value={borrower}
          onChange={(value) => {
            changed();
            setBorrower(value);
          }}
        />
        <TextField
          label="Due date"
          type="date"
          value={due}
          onChange={(e) => {
            changed();
            setDue(e.target.value);
          }}
          InputLabelProps={{ shrink: true }}
          helperText="The school calendar day the copy is due back."
        />
        <Button type="submit" variant="contained" sx={{ ...LIBRARY_TARGET_SX, alignSelf: 'flex-start' }} disabled={!online || !ready || mutation.isPending}>
          {mutation.isPending ? 'Checking out' : 'Check out'}
        </Button>
      </Stack>
      {failure && (
        <LibraryFailureMessage
          failure={failure}
          copy={{
            conflict: DESK_CONFLICT_TEXT,
            stale: DESK_CONFLICT_TEXT,
            notFound: 'We could not find that copy, borrower or reservation in your school. Check them and try again.',
          }}
        />
      )}
      {mutation.data && (
        <LibraryOutcome tone="success" title="Loan recorded">
          <Typography component="span" sx={{ display: 'block' }}>
            {`Due ${formatLibraryDate(mutation.data.due_date)}`}
          </Typography>
          <Typography component="span" variant="body2" sx={{ display: 'block', ...LIBRARY_WRAP_SX }}>
            {`Loan reference: ${mutation.data.id}`}
          </Typography>
        </LibraryOutcome>
      )}
    </Box>
  );
}
