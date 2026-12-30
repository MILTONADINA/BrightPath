/**
 * FR-006 register-licence dialog (POST /library/licences). The expiry is entered
 * in the reader's local time and sent as an ISO 8601 instant.
 */
import { useState } from 'react';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useLibraryIntent } from '@/hooks/useLibraryIntent';
import { useRegisterLibraryLicence } from '@/hooks/useLibraryCopiesLicences';
import { classifyLibraryError } from '@/lib/api/library/library-request';
import { LibraryFailureMessage } from './LibraryViewStates';
import { LIBRARY_TARGET_SX } from './LibraryViewStates.helpers';

function toInstant(local: string): string | null {
  const value = new Date(local);
  return Number.isNaN(value.getTime()) ? null : value.toISOString();
}

export function RegisterLicenceDialog(props: {
  open: boolean;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const online = useOnlineStatus();
  const intent = useLibraryIntent();
  const mutation = useRegisterLibraryLicence();
  const [entitlement, setEntitlement] = useState('');
  const [limit, setLimit] = useState('');
  const [expiry, setExpiry] = useState('');
  const failure = mutation.error ? classifyLibraryError(mutation.error, online) : null;
  const seats = Number(limit);
  const instant = expiry ? toInstant(expiry) : null;
  const ready =
    entitlement.trim() !== '' && Number.isInteger(seats) && seats >= 1 && seats <= 10000 && instant !== null;
  const edit = (set: (value: string) => void) => (value: string) => {
    intent.renew();
    mutation.reset();
    set(value);
  };

  return (
    <Dialog open={props.open} onClose={props.onClose} aria-labelledby="register-licence-title" fullWidth>
      <DialogTitle id="register-licence-title">Register a licence</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField
            label="Entitlement reference"
            value={entitlement}
            onChange={(e) => edit(setEntitlement)(e.target.value)}
            inputProps={{ maxLength: 200 }}
            helperText="The exact reference from the licence agreement."
          />
          <TextField
            label="Seat limit"
            type="number"
            value={limit}
            onChange={(e) => edit(setLimit)(e.target.value)}
            inputProps={{ min: 1, max: 10000, step: 1 }}
            helperText="How many people can use it at the same time."
          />
          <TextField
            label="Expiry"
            type="datetime-local"
            value={expiry}
            onChange={(e) => edit(setExpiry)(e.target.value)}
            InputLabelProps={{ shrink: true }}
          />
          {failure && (
            <LibraryFailureMessage
              failure={failure}
              copy={{ conflict: 'This entitlement is already registered in your school.' }}
            />
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button sx={LIBRARY_TARGET_SX} onClick={props.onClose}>
          Cancel
        </Button>
        <Button
          variant="contained"
          sx={LIBRARY_TARGET_SX}
          disabled={!online || mutation.isPending || !ready}
          onClick={() =>
            instant &&
            mutation.mutate(
              {
                input: { entitlement_ref: entitlement.trim(), concurrency_limit: seats, expires_at: instant },
                intentId: intent.take(),
              },
              {
                onSuccess: () => {
                  intent.renew();
                  props.onDone('Licence registered.');
                },
              },
            )
          }
        >
          {mutation.isPending ? 'Registering' : 'Register licence'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
