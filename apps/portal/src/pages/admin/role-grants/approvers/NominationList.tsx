import { useState } from 'react';
import {
  Button,
  Chip,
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
import BlockIcon from '@mui/icons-material/Block';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import HistoryIcon from '@mui/icons-material/History';
import ScheduleIcon from '@mui/icons-material/Schedule';
import { newIntentId } from '@/lib/domain-persistence/intent-id';
import { familyLabel } from './approver-families';
import type { ApproverRequest, Nomination } from './approvers-api';

const STATES = {
  ACTIVE: { label: 'Active', Icon: CheckCircleIcon },
  SCHEDULED: { label: 'Scheduled', Icon: ScheduleIcon },
  ENDED: { label: 'Ended', Icon: HistoryIcon },
  WITHDRAWN: { label: 'Withdrawn', Icon: BlockIcon },
};

const when = (iso: string) => `${new Date(iso).toISOString().slice(0, 16).replace('T', ' ')} UTC`;

export function NominationList({
  items,
  names,
  selfId,
  canWithdraw,
  onWithdraw,
}: {
  items: Nomination[];
  names: Map<string, string | null>;
  selfId: string | undefined;
  canWithdraw: boolean;
  onWithdraw: (request: ApproverRequest) => void;
}) {
  const [chosen, setChosen] = useState<Nomination | null>(null);
  const [reason, setReason] = useState('');
  const nameOf = (id: string) =>
    id === selfId ? 'You' : (names.get(id) ?? `Person reference ${id}`);
  const close = () => {
    setChosen(null);
    setReason('');
  };
  if (items.length === 0) return <Typography>No approver is named yet.</Typography>;
  return (
    <>
      <List aria-label="Nominations">
        {items.map((item) => {
          const state = STATES[item.state];
          const live = item.state === 'ACTIVE' || item.state === 'SCHEDULED';
          return (
            <ListItem key={item.id} disableGutters divider>
              <Stack spacing={0.5} sx={{ width: '100%', alignItems: 'flex-start' }}>
                <Typography sx={{ overflowWrap: 'anywhere' }}>
                  {familyLabel(item.family)}: {nameOf(item.person_id)}
                </Typography>
                <Chip icon={<state.Icon />} label={state.label} size="small" />
                <Typography variant="body2">
                  From {when(item.effective_from)}
                  {item.effective_to ? ` to ${when(item.effective_to)}` : ''}
                </Typography>
                {item.withdrawn_at && (
                  <Typography variant="body2">
                    Withdrawn {when(item.withdrawn_at)}: {item.withdrawal_reason}
                  </Typography>
                )}
                {live && item.person_id !== selfId && (
                  <Button
                    sx={{ minHeight: 48 }}
                    disabled={!canWithdraw}
                    aria-label={`Withdraw ${nameOf(item.person_id)}, ${familyLabel(item.family)}`}
                    onClick={() => setChosen(item)}
                  >
                    Withdraw
                  </Button>
                )}
              </Stack>
            </ListItem>
          );
        })}
      </List>
      <Dialog open={!!chosen} onClose={close} aria-labelledby="withdraw-approver-title">
        <DialogTitle id="withdraw-approver-title">Withdraw this approver?</DialogTitle>
        <DialogContent>
          <Stack spacing={2}>
            {chosen && (
              <Typography>
                {nameOf(chosen.person_id)} will no longer approve {familyLabel(chosen.family)}. The
                nomination stays in the history.
              </Typography>
            )}
            <TextField
              required
              autoFocus
              margin="dense"
              label="Reason"
              value={reason}
              slotProps={{ htmlInput: { maxLength: 500 } }}
              onChange={(event) => setReason(event.target.value)}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button sx={{ minHeight: 48 }} onClick={close}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color="error"
            sx={{ minHeight: 48 }}
            disabled={!canWithdraw || !reason.trim()}
            onClick={() => {
              if (!chosen) return;
              onWithdraw({
                kind: 'withdraw',
                id: chosen.id,
                body: { intent_id: newIntentId(), family: chosen.family, reason: reason.trim() },
              });
              close();
            }}
          >
            Confirm withdrawal
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
