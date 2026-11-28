/**
 * FR-012: the requester's own leave requests with cancel and appeal. Both are
 * bound to the request version the server sent; while the server projection
 * carries no version the actions stay disabled rather than guessing one.
 */
import { useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  List,
  ListItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import {
  appealLeaveRequest,
  cancelLeaveRequest,
  type LeaveErrorKind,
  type LeaveRequestView,
} from '@/lib/api/work-leave/leave';
import { LeaveStatusChip } from './leave-ui';
import { LEAVE_ERROR_COPY, TARGET_SX, dayOf } from './leave-ui.helpers';
import { useLeaveAction } from './useLeaveAction';

const CANCELLABLE = ['REQUESTED', 'APPROVED', 'PARTLY_APPROVED', 'APPEALED'];
const APPEALABLE = ['REJECTED', 'PARTLY_APPROVED'];

export interface MyLeaveRequestListProps {
  items: LeaveRequestView[];
  blocked: boolean;
  onChanged: () => void;
  onRefusal: (kind: LeaveErrorKind) => void;
}

export function MyLeaveRequestList({ items, blocked, onChanged, onRefusal }: MyLeaveRequestListProps) {
  const action = useLeaveAction();
  const [appealing, setAppealing] = useState<LeaveRequestView | null>(null);
  const [grounds, setGrounds] = useState('');

  async function cancel(row: LeaveRequestView) {
    if (typeof row.version !== 'number') return;
    const version = row.version;
    const result = await action.run(`cancel:${row.id}:${version}`, (intentId) => cancelLeaveRequest(intentId, row.id, version));
    if (result.ok) onChanged();
    else onRefusal(result.kind);
  }

  async function appeal() {
    const row = appealing;
    if (!row || typeof row.version !== 'number' || !grounds.trim()) return;
    const version = row.version;
    const text = grounds.trim();
    const result = await action.run(`appeal:${row.id}:${version}:${text}`, (intentId) =>
      appealLeaveRequest(intentId, row.id, version, text),
    );
    if (result.ok) {
      setAppealing(null);
      setGrounds('');
      onChanged();
    } else {
      onRefusal(result.kind);
    }
  }

  return (
    <>
      {action.errorKind ? (
        <Alert severity={action.errorKind === 'indeterminate' ? 'warning' : 'error'} role="alert">
          {LEAVE_ERROR_COPY[action.errorKind]}
        </Alert>
      ) : null}
      <List aria-label="My leave requests">
        {items.map((row) => {
          const versioned = typeof row.version === 'number';
          return (
            <ListItem key={row.id} divider sx={{ display: 'block', py: 2 }}>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { sm: 'center' } }}>
                <LeaveStatusChip state={row.state} />
                <Typography sx={{ flexGrow: 1 }}>
                  {row.leave_type_code ?? row.category}: {dayOf(row.start_date)} to {dayOf(row.end_date)} ({row.days} days)
                </Typography>
                {CANCELLABLE.includes(row.state) ? (
                  <Button
                    variant="outlined"
                    sx={TARGET_SX}
                    disabled={blocked || action.busy || !versioned}
                    onClick={() => void cancel(row)}
                    aria-label={`Cancel leave from ${dayOf(row.start_date)}`}
                  >
                    Cancel request
                  </Button>
                ) : null}
                {APPEALABLE.includes(row.state) ? (
                  <Button
                    variant="outlined"
                    sx={TARGET_SX}
                    disabled={blocked || action.busy || !versioned}
                    onClick={() => setAppealing(row)}
                    aria-label={`Appeal decision on leave from ${dayOf(row.start_date)}`}
                  >
                    Appeal
                  </Button>
                ) : null}
              </Stack>
              {row.state === 'REQUESTED' ? (
                <Typography variant="body2" color="text.secondary">
                  Waiting for your manager&apos;s decision.
                </Typography>
              ) : null}
              {!versioned && (CANCELLABLE.includes(row.state) || APPEALABLE.includes(row.state)) ? (
                <Typography variant="body2" color="text.secondary">
                  Changes to this request are not available yet.
                </Typography>
              ) : null}
            </ListItem>
          );
        })}
      </List>
      <Dialog open={appealing !== null} onClose={() => setAppealing(null)} aria-labelledby="appeal-title">
        <DialogTitle id="appeal-title">Appeal this decision</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            label="Why should this decision be reviewed?"
            value={grounds}
            onChange={(e) => setGrounds(e.target.value)}
            multiline
            minRows={3}
            fullWidth
            required
            slotProps={{ htmlInput: { maxLength: 1000 } }}
            sx={{ mt: 1 }}
          />
        </DialogContent>
        <DialogActions>
          <Button sx={TARGET_SX} onClick={() => setAppealing(null)}>
            Close
          </Button>
          <Button
            sx={TARGET_SX}
            variant="contained"
            disabled={blocked || action.busy || !grounds.trim()}
            onClick={() => void appeal()}
          >
            Send appeal
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
