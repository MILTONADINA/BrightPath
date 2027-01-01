import { useState } from 'react';
import {
  Alert,
  Button,
  Checkbox,
  Chip,
  FormControlLabel,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import {
  REASONS,
  type Action,
  type CaseItem,
  type LinkItem,
  type Reason,
  type SameContact,
} from './guardian-review-api';

export type Send = (body: Record<string, unknown>) => void;

function isReason(value: string): value is Reason {
  return Object.prototype.hasOwnProperty.call(REASONS, value);
}

function useReasonFields() {
  const [reason, setReason] = useState<Reason>('custody_dispute');
  const [notes, setNotes] = useState('');
  const fields = (
    <>
      <TextField
        select
        label="Reason"
        value={reason}
        onChange={(e) => {
          if (isReason(e.target.value)) setReason(e.target.value);
        }}
      >
        {Object.entries(REASONS).map(([key, label]) => (
          <MenuItem key={key} value={key}>
            {label}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        label="Evidence and source"
        helperText="Name the record you checked. This is kept permanently."
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        slotProps={{ htmlInput: { maxLength: 240 } }}
      />
    </>
  );
  return { fields, body: { reason, evidence: notes.trim() }, ready: notes.trim().length > 0 };
}

/** Records with the same phone or e-mail are held together unless unticked. */
function useSameContact(records: SameContact[] = []) {
  const [left, setLeft] = useState<string[]>([]);
  const choice = records.map((record) => (
    <FormControlLabel
      key={record.party_id}
      label={`Also hold ${record.guardian} (same phone or e-mail)`}
      control={
        <Checkbox
          checked={!left.includes(record.party_id)}
          onChange={(e) =>
            setLeft((ids) =>
              e.target.checked
                ? ids.filter((id) => id !== record.party_id)
                : [...ids, record.party_id]
            )
          }
        />
      }
    />
  ));
  return { choice, extra: left.length ? { leave_ids: left } : {} };
}

export function LinkCard({ link, busy, send }: { link: LinkItem; busy: boolean; send: Send }) {
  const { fields, body, ready } = useReasonFields();
  const [open, setOpen] = useState(false);
  const same = useSameContact(link.same_contact);
  const pair = {
    learner_id: link.learner_id,
    party_type: link.party_type,
    party_id: link.party_id,
  };
  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Stack spacing={2}>
        <Typography component="h3" variant="subtitle1">
          {link.learner} — {link.guardian}
        </Typography>
        {!open ? (
          <Button onClick={() => setOpen(true)}>Review this link</Button>
        ) : (
          <>
            {fields}
            {same.choice}
            <Button
              variant="contained"
              color="warning"
              disabled={busy || !ready}
              onClick={() => send({ action: 'hold', ...pair, ...body, ...same.extra })}
            >
              Put on hold now
            </Button>
            <Button
              disabled={busy || !ready}
              onClick={() => send({ action: 'propose_end', ...pair, ...body })}
            >
              Propose ending
            </Button>
          </>
        )}
      </Stack>
    </Paper>
  );
}

export function CaseCard({ item, busy, send }: { item: CaseItem; busy: boolean; send: Send }) {
  const { fields, body, ready } = useReasonFields();
  const needsFields = item.can_hold || item.can_propose;
  const same = useSameContact(item.can_hold ? item.same_contact : []);
  const act = (action: Action, extra: object = {}) =>
    send({ action, case_id: item.case_id, expected_version: item.version, ...extra });
  const button = (show: boolean, action: Action, label: string) =>
    show && (
      <Button variant="outlined" disabled={busy} onClick={() => act(action)}>
        {label}
      </Button>
    );
  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Stack spacing={2}>
        <Typography component="h3" variant="subtitle1">
          {item.learner} — {item.guardian}
        </Typography>
        <Stack direction="row" spacing={1}>
          <Chip label={{ held: 'Held', ended: 'Ended' }[item.state] ?? 'Not held'} />
          {item.overdue && <Chip color="error" label="Overdue" />}
          {item.waiting && <Chip color="info" label="Waiting for a second person" />}
        </Stack>
        {item.new_person_added && (
          <Alert severity="warning">
            A new person or pickup authority was added to this learner after the hold. Check who it
            is.
          </Alert>
        )}
        {item.reason && (
          <Typography>
            {REASONS[item.reason]}: {item.evidence}
          </Typography>
        )}
        {!item.can_hold && !!item.same_contact?.length && (
          <Alert severity="warning">
            Same phone or e-mail, still linked:{' '}
            {item.same_contact.map((r) => r.guardian).join(', ')}
          </Alert>
        )}
        {item.suspended_pickups?.map((pickup) => (
          <Button
            key={pickup.pickup_id}
            variant="outlined"
            disabled={busy}
            onClick={() => act('release_pickup', { pickup_id: pickup.pickup_id })}
          >
            Release {pickup.name}
          </Button>
        ))}
        {!!item.companions?.length && (
          <Typography>
            Lifted together with {item.companions.map((c) => c.guardian).join(', ')}
          </Typography>
        )}
        {!item.can_lift && !item.can_confirm && item.state === 'held' && (
          <Alert severity="info">Another named reviewer must lift or end this hold.</Alert>
        )}
        {needsFields && fields}
        {same.choice}
        {item.can_hold && (
          <Button
            color="warning"
            variant="contained"
            disabled={busy || !ready}
            onClick={() => act('hold', { ...body, ...same.extra })}
          >
            Put on hold now
          </Button>
        )}
        {item.can_propose && (
          <Button disabled={busy || !ready} onClick={() => act('propose_end', body)}>
            Propose ending
          </Button>
        )}
        {button(item.can_withdraw, 'withdraw', 'Withdraw proposal')}
        {button(item.can_reject, 'reject', 'Reject proposal')}
        {button(item.can_confirm, 'confirm_end', 'Confirm ending')}
        {item.can_lift && (
          <Button
            variant="outlined"
            disabled={busy}
            onClick={() =>
              act('lift', {
                companions: item.companions?.map((c) => ({
                  case_id: c.case_id,
                  expected_version: c.version,
                })),
              })
            }
          >
            Lift hold
          </Button>
        )}
      </Stack>
    </Paper>
  );
}
