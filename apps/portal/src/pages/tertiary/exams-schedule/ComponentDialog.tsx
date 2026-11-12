/**
 * Adds a distinct exam component for one course offering and period
 * (US-87.4). Several components per course are legitimate; a replay of the
 * same action is deduplicated by its intent id.
 */
import { useEffect, useState } from 'react';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { createExamComponent } from '@/lib/api/tertiary-exams-schedule';
import { ErrorPanel } from './shared/ScheduleStates';
import { useIntentMutation } from './shared/useIntentMutation';
import { useOnline } from './shared/useOnline';

const KEY_PATTERN = /^[a-z0-9][a-z0-9_-]{0,62}$/;

interface Props {
  open: boolean;
  examPeriodId: string;
  offeringIds: string[];
  componentsKey: readonly unknown[];
  onClose: () => void;
}

export function ComponentDialog({ open, examPeriodId, offeringIds, componentsKey, onClose }: Props) {
  const online = useOnline();
  const [offering, setOffering] = useState('');
  const [key, setKey] = useState('');
  const [name, setName] = useState('');
  const create = useIntentMutation(
    (vars: { offering: string; key: string; name: string }, intentId: string) =>
      createExamComponent(
        {
          exam_period_id: examPeriodId,
          course_offering_id: vars.offering,
          component_key: vars.key,
          name: vars.name.trim(),
        },
        intentId,
      ),
    [componentsKey as unknown[]],
  );
  const { startNewIntent } = create;

  useEffect(() => {
    if (open) {
      startNewIntent();
      setOffering(offeringIds[0] ?? '');
      setKey('');
      setName('');
    }
  }, [open, offeringIds, startNewIntent]);

  const keyValid = KEY_PATTERN.test(key);
  const canSubmit = online && offering && keyValid && name.trim().length > 0 && !create.isPending;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth aria-labelledby="component-dialog-title">
      <DialogTitle id="component-dialog-title">Add exam component</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <TextField
            select
            label="Course offering"
            value={offering}
            onChange={(e) => setOffering(e.target.value)}
            helperText={offeringIds.length === 0 ? 'No course offerings are scheduled in this period yet.' : ' '}
          >
            {offeringIds.map((id) => (
              <MenuItem key={id} value={id}>
                {id}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label="Component key"
            value={key}
            onChange={(e) => setKey(e.target.value.toLowerCase())}
            error={key.length > 0 && !keyValid}
            helperText="Lowercase letters, digits, hyphen or underscore, for example paper-1"
            inputProps={{ maxLength: 63 }}
          />
          <TextField
            label="Component name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            inputProps={{ maxLength: 200 }}
            helperText="For example Paper 1 (written)"
          />
          {create.error ? <ErrorPanel error={create.error} context="component" /> : null}
          {create.isSuccess ? <span role="status">Component saved.</span> : null}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{create.isSuccess ? 'Close' : 'Cancel'}</Button>
        {!create.isSuccess ? (
          <Button
            variant="contained"
            disabled={!canSubmit}
            onClick={() => create.mutate({ offering, key, name })}
          >
            {create.isPending ? 'Saving...' : 'Save component'}
          </Button>
        ) : null}
      </DialogActions>
    </Dialog>
  );
}
