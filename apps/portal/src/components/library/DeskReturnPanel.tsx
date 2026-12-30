/**
 * FR-006 desk return (POST /library/return/:borrowingId, FR-020). A return is
 * never blocked by a fine: an unpaid fine is shown next to the recorded return
 * as a separate fact. Overdue is never shown as "lost".
 * The desk finds the open loan from the copy identifier (DeskCopyLookup) or
 * takes the loan reference shown at checkout.
 */
import { useState, type FormEvent } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useLibraryIntent } from '@/hooks/useLibraryIntent';
import { useReturnLibraryLoan, type LibraryDeskReturn } from '@/hooks/useLibraryCirculationDesk';
import { isAlreadyReturnedError, isBeforeDay } from '@/lib/api/library/circulation-desk';
import { classifyLibraryError, formatLibraryDate } from '@/lib/api/library/library-request';
import { isReference } from './DeskBorrowerFields.helpers';
import { DeskCopyLookup } from './DeskCopyLookup';
import { LibraryFailureMessage, LibraryOutcome } from './LibraryViewStates';
import { LIBRARY_TARGET_SX } from './LibraryViewStates.helpers';

export const RETURN_WITH_FINE_TEXT = 'Return recorded. This borrower also has an unpaid fine, which is separate.';

function PastDue({ result }: { result: LibraryDeskReturn }) {
  const { due_date: due, returned_date: returned } = result.loan;
  if (!due || !returned || !isBeforeDay(due, returned)) return null;
  return (
    <Typography component="span" sx={{ display: 'block' }}>
      {`Past due since ${formatLibraryDate(due, { day: 'numeric', month: 'long' })}`}
    </Typography>
  );
}

function ReturnOutcome({ result }: { result: LibraryDeskReturn }) {
  if (result.replay) {
    return (
      <LibraryOutcome tone="replay" title="Already returned">
        {result.loan.returned_date
          ? `This loan was already returned on ${formatLibraryDate(result.loan.returned_date)}. Nothing changed.`
          : 'This loan was already returned. Nothing changed.'}
      </LibraryOutcome>
    );
  }
  return (
    <LibraryOutcome tone="success" title="Returned">
      <Typography component="span" sx={{ display: 'block' }}>
        {result.hasUnpaidFine ? RETURN_WITH_FINE_TEXT : 'Return recorded.'}
      </Typography>
      <PastDue result={result} />
      {result.loan.conditionDisputed && (
        <Typography component="span" sx={{ display: 'block' }}>
          The condition dispute was recorded separately.
        </Typography>
      )}
    </LibraryOutcome>
  );
}

export function DeskReturnPanel() {
  const online = useOnlineStatus();
  const intent = useLibraryIntent();
  const mutation = useReturnLibraryLoan();
  const [loanId, setLoanId] = useState('');
  const [disputed, setDisputed] = useState(false);
  const alreadyReturned = mutation.error ? isAlreadyReturnedError(mutation.error) : false;
  const failure = mutation.error && !alreadyReturned ? classifyLibraryError(mutation.error, online) : null;
  const ready = isReference(loanId);

  const changed = () => {
    intent.renew();
    mutation.reset();
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!ready) return;
    mutation.mutate(
      { borrowingId: loanId.trim(), conditionDisputed: disputed, intentId: intent.take() },
      { onSuccess: () => intent.renew() },
    );
  };

  return (
    <Box component="section" aria-labelledby="desk-return-heading" sx={{ display: 'grid', gap: 2 }}>
      <Typography id="desk-return-heading" component="h2" variant="h6">
        Return
      </Typography>
      <DeskCopyLookup
        openLoan
        onFound={({ loan }) => {
          if (!loan) return;
          changed();
          setLoanId(loan.id);
        }}
      />
      <Stack component="form" spacing={2} onSubmit={submit} noValidate>
        <TextField
          label="Loan reference"
          value={loanId}
          onChange={(e) => {
            changed();
            setLoanId(e.target.value);
          }}
          helperText="Filled in by Find, or the loan reference shown when the copy was checked out."
        />
        <FormControlLabel
          sx={{ minHeight: 48 }}
          control={
            <Checkbox
              checked={disputed}
              onChange={(e) => {
                changed();
                setDisputed(e.target.checked);
              }}
            />
          }
          label="The condition of the copy is disputed"
        />
        <Button type="submit" variant="contained" sx={{ ...LIBRARY_TARGET_SX, alignSelf: 'flex-start' }} disabled={!online || !ready || mutation.isPending}>
          {mutation.isPending ? 'Recording return' : 'Record return'}
        </Button>
      </Stack>
      {alreadyReturned && (
        <LibraryOutcome tone="replay" title="Already returned">
          This loan was already returned. Nothing changed.
        </LibraryOutcome>
      )}
      {failure && (
        <LibraryFailureMessage
          failure={failure}
          copy={{
            conflict: 'This loan changed while you were returning it. Check the loan reference and try again.',
            notFound: 'We could not find that loan in your school. Check the loan reference and try again.',
          }}
        />
      )}
      {mutation.data && <ReturnOutcome result={mutation.data} />}
    </Box>
  );
}
