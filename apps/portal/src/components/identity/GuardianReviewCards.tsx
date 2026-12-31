import { useState } from "react";
import { Alert, Button, Chip, MenuItem, Paper, Stack, TextField, Typography } from "@mui/material";
import { REASONS, type Action, type CaseItem, type LinkItem, type Reason } from "./guardian-review-api";

export type Send = (body: Record<string, unknown>) => void;

function isReason(value: string): value is Reason {
  return Object.prototype.hasOwnProperty.call(REASONS, value);
}

function useReasonFields() {
  const [reason, setReason] = useState<Reason>("custody_dispute");
  const [notes, setNotes] = useState("");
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

export function LinkCard({ link, busy, send }: { link: LinkItem; busy: boolean; send: Send }) {
  const { fields, body, ready } = useReasonFields();
  const [open, setOpen] = useState(false);
  const pair = { learner_id: link.learner_id, party_type: link.party_type, party_id: link.party_id };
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
            <Button
              variant="contained"
              color="warning"
              disabled={busy || !ready}
              onClick={() => send({ action: "hold", ...pair, ...body })}
            >
              Put on hold now
            </Button>
            <Button
              disabled={busy || !ready}
              onClick={() => send({ action: "propose_end", ...pair, ...body })}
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
          <Chip label={{ held: "Held", ended: "Ended" }[item.state] ?? "Not held"} />
          {item.overdue && <Chip color="error" label="Overdue" />}
          {item.waiting && <Chip color="info" label="Waiting for a second person" />}
        </Stack>
        {item.new_person_added && (
          <Alert severity="warning">
            A new person or pickup authority was added to this learner after the hold. Check who it is.
          </Alert>
        )}
        {item.reason && (
          <Typography>
            {REASONS[item.reason]}: {item.evidence}
          </Typography>
        )}
        {!item.can_lift && !item.can_confirm && item.state === "held" && (
          <Alert severity="info">Another named reviewer must lift or end this hold.</Alert>
        )}
        {needsFields && fields}
        {item.can_hold && (
          <Button color="warning" variant="contained" disabled={busy || !ready} onClick={() => act("hold", body)}>
            Put on hold now
          </Button>
        )}
        {item.can_propose && (
          <Button disabled={busy || !ready} onClick={() => act("propose_end", body)}>
            Propose ending
          </Button>
        )}
        {button(item.can_withdraw, "withdraw", "Withdraw proposal")}
        {button(item.can_reject, "reject", "Reject proposal")}
        {button(item.can_confirm, "confirm_end", "Confirm ending")}
        {button(item.can_lift, "lift", "Lift hold")}
      </Stack>
    </Paper>
  );
}
