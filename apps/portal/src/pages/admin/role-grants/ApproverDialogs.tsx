import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useGuardedLeave, useUnsavedInputGuard } from '@/hooks/useUnsavedInputGuard';
import { ApproverCapabilityNote } from './ApproverCapabilityNote';
import { approverError } from './approvers-api';
import { fetchGrantablePeople } from './named-permissions/named-permissions-api';

export interface ApproverNaming {
  person_id: string;
  effective_to: string;
  reason: string;
}

interface NameProps {
  school: string;
  family: string;
  familyName: string;
  self: string;
  onClose: () => void;
  onConfirm: (naming: ApproverNaming) => void;
}

/** The person is chosen from the server's list of this school's staff (FR-097); no field takes an identifier. */
export function ApproverNameDialog({ school, family, familyName, self, onClose, onConfirm }: NameProps) {
  const [search, setSearch] = useState('');
  const [person, setPerson] = useState('');
  const [until, setUntil] = useState('');
  const [reason, setReason] = useState('');
  const staff = useQuery({
    queryKey: ['approver-nominees', school, search],
    queryFn: () => fetchGrantablePeople(school, search.trim()),
    retry: false,
  });
  useUnsavedInputGuard(!!(person || until || reason), JSON.stringify([person, until, reason]));
  const guardedLeave = useGuardedLeave();
  const cancel = () => void guardedLeave(async () => onClose());
  const others = (staff.data?.items ?? []).filter((candidate) => candidate.id !== self);
  const today = new Date().toLocaleDateString('en-CA');
  return (
    <Dialog open onClose={cancel} fullWidth aria-labelledby="approver-name-title">
      <DialogTitle id="approver-name-title">Name an approver: {familyName}</DialogTitle>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          // The chosen day is included: the nomination ends at its last second, local time.
          onConfirm({ person_id: person, effective_to: new Date(`${until}T23:59:59`).toISOString(), reason: reason.trim() });
        }}
      >
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              label="Search staff"
              value={search}
              autoFocus
              slotProps={{ htmlInput: { maxLength: 100 } }}
              onChange={(e) => {
                setSearch(e.target.value);
                setPerson('');
              }}
            />
            {staff.isError && (
              <Alert severity="error">
                Staff lookup failed. {approverError(staff.error)}{' '}
                <Button onClick={() => void staff.refetch()}>Retry staff lookup</Button>
              </Alert>
            )}
            <TextField
              select
              required
              label="Person"
              value={person}
              onChange={(e) => setPerson(e.target.value)}
              SelectProps={{ native: true }}
              slotProps={{ inputLabel: { shrink: true } }}
            >
              <option value="">{staff.isLoading ? 'Loading staff' : 'Choose a person'}</option>
              {others.map((candidate) => (
                <option key={candidate.id} value={candidate.id}>
                  {candidate.display_name || 'A person with no name on file'}
                </option>
              ))}
            </TextField>
            <ApproverCapabilityNote school={school} family={family} person={person} />
            {staff.data?.next_cursor && (
              <Typography variant="body2">More staff match than are listed. Type part of the name.</Typography>
            )}
            <TextField
              required
              type="date"
              label="Until"
              value={until}
              onChange={(e) => setUntil(e.target.value)}
              slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: today } }}
              helperText="The nomination starts now and ends at the end of this day."
            />
            <TextField
              required
              multiline
              label="Reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              slotProps={{ htmlInput: { maxLength: 500 } }}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={cancel}>Cancel</Button>
          <Button type="submit" disabled={!person || !until || !reason.trim()}>
            Name approver
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

export function ApproverWithdrawDialog({
  personName,
  onClose,
  onConfirm,
}: {
  personName: string;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState('');
  useUnsavedInputGuard(!!reason, reason);
  const guardedLeave = useGuardedLeave();
  const cancel = () => void guardedLeave(async () => onClose());
  return (
    <Dialog open onClose={cancel} fullWidth aria-labelledby="approver-withdraw-title">
      <DialogTitle id="approver-withdraw-title">Withdraw {personName}</DialogTitle>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onConfirm(reason.trim());
        }}
      >
        <DialogContent>
          <TextField
            required
            fullWidth
            multiline
            autoFocus
            margin="dense"
            label="Reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            slotProps={{ htmlInput: { maxLength: 500 } }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={cancel}>Cancel</Button>
          <Button type="submit" disabled={!reason.trim()}>
            Withdraw approver
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
