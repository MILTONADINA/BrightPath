/**
 * FR-006 desk lookup by the identifier printed on a copy (GET
 * /library/copies?copy_identifier=). The server matches the exact identifier in
 * the caller's school; nothing is matched in the browser. With `openLoan` the
 * desk then reads the open loan on that copy (GET /library/loans?copy_id=&open=true)
 * so the librarian does not need the loan reference.
 */
import { useState, type FormEvent } from 'react';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { useMutation } from '@tanstack/react-query';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { findLibraryCopyByIdentifier, type LibraryCopy } from '@/lib/api/library/copies-licences';
import { findOpenLoanForCopy, type LibraryDeskLoan } from '@/lib/api/library/reads';
import { classifyLibraryError } from '@/lib/api/library/library-request';
import { LibraryFailureMessage, LibraryOutcome } from './LibraryViewStates';
import { LIBRARY_TARGET_SX } from './LibraryViewStates.helpers';

export interface DeskLookupResult {
  copy: LibraryCopy | null;
  loan: LibraryDeskLoan | null;
}

export function DeskCopyLookup(props: { openLoan?: boolean; onFound: (result: DeskLookupResult) => void }) {
  const online = useOnlineStatus();
  const [identifier, setIdentifier] = useState('');
  const lookup = useMutation({
    mutationFn: async (value: string): Promise<DeskLookupResult> => {
      const copy = await findLibraryCopyByIdentifier(value);
      const loan = copy && props.openLoan ? await findOpenLoanForCopy(copy.id) : null;
      return { copy, loan };
    },
    onSuccess: props.onFound,
    retry: false,
  });
  const failure = lookup.error ? classifyLibraryError(lookup.error, online) : null;
  const value = identifier.trim();
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (value) lookup.mutate(value);
  };
  const missing = lookup.data && (!lookup.data.copy || (props.openLoan && !lookup.data.loan));

  return (
    <Stack component="form" spacing={1} onSubmit={submit} noValidate aria-label={`Find a copy by its identifier for ${props.openLoan ? 'return' : 'checkout'}`}>
      <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <TextField
          label="Copy identifier"
          value={identifier}
          onChange={(e) => {
            lookup.reset();
            setIdentifier(e.target.value);
          }}
          inputProps={{ maxLength: 100 }}
          helperText="The identifier printed or scanned on the copy."
        />
        <Button type="submit" variant="outlined" sx={LIBRARY_TARGET_SX} disabled={!online || !value || lookup.isPending}>
          {lookup.isPending ? 'Finding' : 'Find'}
        </Button>
      </Stack>
      {failure && <LibraryFailureMessage failure={failure} copy={{ conflict: 'The copy changed while it was being looked up. Find it again.' }} />}
      {missing && (
        <LibraryOutcome tone="replay" title={lookup.data?.copy ? 'No open loan' : 'Not found'}>
          {lookup.data?.copy
            ? 'This copy has no open loan in your school. Nothing to return.'
            : 'No copy with that identifier is registered in your school.'}
        </LibraryOutcome>
      )}
    </Stack>
  );
}
