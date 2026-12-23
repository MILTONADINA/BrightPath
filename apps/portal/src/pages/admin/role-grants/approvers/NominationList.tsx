import { useState } from 'react';
import CancelIcon from '@mui/icons-material/Cancel';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ScheduleIcon from '@mui/icons-material/Schedule';
import {
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
} from '@mui/material';
import { CONDUCT_FAMILIES, type Nomination } from './approvers-api';

const STATES = {
  ACTIVE: { label: 'Active', icon: <CheckCircleIcon /> },
  SCHEDULED: { label: 'Scheduled', icon: <ScheduleIcon /> },
  ENDED: { label: 'Ended', icon: <CancelIcon /> },
  WITHDRAWN: { label: 'Withdrawn', icon: <CancelIcon /> },
} as const;

interface Props {
  items: Nomination[];
  names: ReadonlyMap<string, string>;
  busy: boolean;
  onWithdraw: (nomination: Nomination, reason: string) => void;
}

export function NominationList({ items, names, busy, onWithdraw }: Props) {
  const [ending, setEnding] = useState<Nomination | null>(null);
  const [reason, setReason] = useState('');
  const close = () => {
    setEnding(null);
    setReason('');
  };
  return (
    <TableContainer>
      <Table aria-label="Named approvers">
        <TableHead>
          <TableRow>
            <TableCell>Person</TableCell>
            <TableCell>Approves</TableCell>
            <TableCell>Until</TableCell>
            <TableCell>Status</TableCell>
            <TableCell>Action</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {items.map((item) => (
            <TableRow key={item.id}>
              <TableCell>{names.get(item.person_id) ?? item.person_id}</TableCell>
              <TableCell>{CONDUCT_FAMILIES[item.family] ?? item.family}</TableCell>
              <TableCell>
                {item.effective_to ? new Date(item.effective_to).toLocaleDateString() : 'No end'}
              </TableCell>
              <TableCell>
                <Chip icon={STATES[item.state].icon} label={STATES[item.state].label} />
              </TableCell>
              <TableCell>
                {(item.state === 'ACTIVE' || item.state === 'SCHEDULED') && (
                  <Button sx={{ minHeight: 48 }} disabled={busy} onClick={() => setEnding(item)}>
                    Withdraw
                  </Button>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <Dialog open={!!ending} onClose={close} fullWidth aria-labelledby="withdraw-title">
        <DialogTitle id="withdraw-title">Withdraw this nomination</DialogTitle>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (ending) onWithdraw(ending, reason.trim());
            close();
          }}
        >
          <DialogContent>
            <TextField
              fullWidth
              required
              autoFocus
              margin="dense"
              label="Why it ends"
              value={reason}
              slotProps={{ htmlInput: { maxLength: 500 } }}
              onChange={(e) => setReason(e.target.value)}
            />
          </DialogContent>
          <DialogActions>
            <Button sx={{ minHeight: 48 }} onClick={close}>
              Cancel
            </Button>
            <Button
              sx={{ minHeight: 48 }}
              type="submit"
              variant="contained"
              disabled={!reason.trim()}
            >
              Confirm withdrawal
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </TableContainer>
  );
}
