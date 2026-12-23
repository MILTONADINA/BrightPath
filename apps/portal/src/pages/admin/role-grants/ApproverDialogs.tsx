import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField } from '@mui/material';
import { useGuardedLeave, useUnsavedInputGuard } from '@/hooks/useUnsavedInputGuard';
import { fetchGrantCandidates, grantError } from './grants-api';

export interface ApproverNaming {
  person_id: string;
  effective_to: string;
  reason: string;
}

interface NameProps {
  school: string;
  familyName: string;
  self: string;
  onClose: () => void;
  onConfirm: (naming: ApproverNaming) => void;
}

/** The person is chosen from the server's school candidate list; no field takes an identifier. */
export function ApproverNameDialog({ school, familyName, self, onClose, onConfirm }: NameProps) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [person, setPerson] = useState('');
  const [until, setUntil] = useState('');
  const [reason, setReason] = useState('');
  const staff = useQuery({
    queryKey: ['approver-candidates', school, search, page],
    queryFn: () => fetchGrantCandidates({ schoolId: school, q: search, page, limit: 25 }),
    retry: false,
  });
  useUnsavedInputGuard(!!(person || until || reason), JSON.stringify([person, until, reason]));
  const guardedLeave = useGuardedLeave();
  const cancel = () => void guardedLeave(async () => onClose());
  const others = (staff.data?.data ?? []).filter((candidate) => candidate.id !== self);
  const more = !!staff.data && page * staff.data.meta.limit < staff.data.meta.total;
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
                setPage(1);
                setPerson('');
              }}
            />
            {staff.isError && (
              <Alert severity="error">
                Staff lookup failed. {grantError(staff.error)}{' '}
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
            {(page > 1 || more) && (
              <Stack direction="row" spacing={1}>
                <Button disabled={page === 1} onClick={() => { setPage(page - 1); setPerson(''); }}>
                  Previous staff page
                </Button>
                <Button disabled={!more} onClick={() => { setPage(page + 1); setPerson(''); }}>
                  Next staff page
                </Button>
              </Stack>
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
