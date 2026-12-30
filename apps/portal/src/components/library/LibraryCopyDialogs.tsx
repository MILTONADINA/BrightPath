/**
 * FR-006 register-copy and retire-copy dialogs. MUI Dialog returns focus to the
 * control that opened it when it closes. Each attempt carries one intent id; a
 * retry of the same attempt reuses it, a changed form gets a new one.
 */
import { useState } from 'react';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useLibraryIntent } from '@/hooks/useLibraryIntent';
import { useRegisterLibraryCopy, useRetireLibraryCopy } from '@/hooks/useLibraryCopiesLicences';
import {
  LIBRARY_COPY_CONDITIONS,
  copyConditionLabel,
  type LibraryCopy,
  type LibraryCopyCondition,
} from '@/lib/api/library/copies-licences';
import { classifyLibraryError } from '@/lib/api/library/library-request';
import type { CatalogueTitle } from '@/lib/api/library/catalogue';
import { LibraryFailureMessage } from './LibraryViewStates';
import { LIBRARY_TARGET_SX, LIBRARY_WRAP_SX } from './LibraryViewStates.helpers';

export function RegisterCopyDialog(props: {
  open: boolean;
  titles: CatalogueTitle[];
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const online = useOnlineStatus();
  const intent = useLibraryIntent();
  const mutation = useRegisterLibraryCopy();
  const [titleId, setTitleId] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [condition, setCondition] = useState<LibraryCopyCondition>('good');
  const failure = mutation.error ? classifyLibraryError(mutation.error, online) : null;
  const edit = <T,>(set: (value: T) => void) => (value: T) => {
    intent.renew();
    mutation.reset();
    set(value);
  };

  const submit = () => {
    mutation.mutate(
      { input: { title_id: titleId, copy_identifier: identifier.trim(), condition }, intentId: intent.take() },
      {
        onSuccess: (copy) => {
          intent.renew();
          props.onDone(`Copy ${copy.copy_identifier} registered.`);
        },
      },
    );
  };

  return (
    <Dialog open={props.open} onClose={props.onClose} aria-labelledby="register-copy-title" fullWidth>
      <DialogTitle id="register-copy-title">Register a copy</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField
            select
            label="Title"
            value={titleId}
            onChange={(e) => edit(setTitleId)(e.target.value)}
            helperText={props.titles.length === 0 ? 'Add a title to the catalogue first.' : undefined}
          >
            {props.titles.map((title) => (
              <MenuItem key={title.id} value={title.id} lang={title.language || undefined} sx={LIBRARY_WRAP_SX}>
                {title.title}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label="Copy identifier"
            value={identifier}
            onChange={(e) => edit(setIdentifier)(e.target.value)}
            inputProps={{ maxLength: 100 }}
            helperText="Letters, numbers, dots, slashes and dashes. Unique in your school."
          />
          <TextField
            select
            label="Condition"
            value={condition}
            onChange={(e) => edit(setCondition)(e.target.value as LibraryCopyCondition)}
          >
            {LIBRARY_COPY_CONDITIONS.map((value) => (
              <MenuItem key={value} value={value}>
                {copyConditionLabel(value)}
              </MenuItem>
            ))}
          </TextField>
          {failure && (
            <LibraryFailureMessage
              failure={failure}
              copy={{
                conflict: 'This copy identifier is already registered in your school. Use a different identifier.',
                notFound: 'That title is not in your school catalogue. Choose another title.',
              }}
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
          disabled={!online || mutation.isPending || !titleId || identifier.trim() === ''}
          onClick={submit}
        >
          {mutation.isPending ? 'Registering' : 'Register copy'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export function RetireCopyDialog(props: {
  copy: LibraryCopy | null;
  onClose: () => void;
  onDone: (message: string) => void;
  onReload: () => void;
}) {
  const online = useOnlineStatus();
  const intent = useLibraryIntent();
  const mutation = useRetireLibraryCopy();
  const failure = mutation.error ? classifyLibraryError(mutation.error, online) : null;
  const copy = props.copy;
  const close = () => {
    intent.renew();
    mutation.reset();
    props.onClose();
  };

  return (
    <Dialog open={copy !== null} onClose={close} aria-labelledby="retire-copy-title" fullWidth>
      <DialogTitle id="retire-copy-title">Retire this copy?</DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          <DialogContentText sx={LIBRARY_WRAP_SX}>
            {copy ? `Copy ${copy.copy_identifier} will no longer be lent. A copy on loan cannot be retired.` : ''}
          </DialogContentText>
          {failure && (
            <LibraryFailureMessage
              failure={failure}
              copy={{
                conflict:
                  'This copy could not be retired. It may be on loan, already retired, or changed since you loaded the list. Reload the list and try again.',
                stale: 'This copy changed since you loaded the list. Reload the list and try again.',
              }}
            />
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        {failure && (failure.kind === 'conflict' || failure.kind === 'stale') && (
          <Button
            sx={LIBRARY_TARGET_SX}
            onClick={() => {
              props.onReload();
              close();
            }}
          >
            Reload the list
          </Button>
        )}
        <Button sx={LIBRARY_TARGET_SX} onClick={close}>
          Cancel
        </Button>
        <Button
          variant="contained"
          color="warning"
          sx={LIBRARY_TARGET_SX}
          disabled={!online || mutation.isPending || copy === null}
          onClick={() =>
            copy &&
            mutation.mutate(
              { copy, intentId: intent.take() },
              {
                onSuccess: (retired) => {
                  intent.renew();
                  mutation.reset();
                  props.onDone(`Copy ${retired.copy_identifier || copy.copy_identifier} retired.`);
                },
              },
            )
          }
        >
          {mutation.isPending ? 'Retiring' : 'Retire copy'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
