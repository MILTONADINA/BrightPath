/**
 * Account and contact (US-21.4, FR-014, FR-027, FR-007). The contact change
 * ceremony: start (new contact), prove the current contact by code or by the
 * school's call-back when it is lost, prove the new contact by code, then the
 * outcome (proof pending, disputed, completed). The backend keeps this
 * operation server-denied in the current profile, so the denied state is
 * rendered only from the server's answer (nothing is probed on mount).
 *
 * Nothing is queued offline: every action is disabled while offline, and the
 * new contact lives only in component memory (never stored or cached).
 */
import { useState, type FormEvent } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import type {
  IdentityContactChange,
  IdentityContactChangeResult,
  IdentityContactChannel,
} from "@/lib/api/identity/identity-api-types";
import type { IdentityOutcome } from "@/lib/api/identity/identity-error-map";
import { IDENTITY_COPY } from "./identity-copy";
import { IDENTITY_TARGET_SX } from "./identity-state";
import { IdentityOutcomeMessage } from "./IdentityOutcomeMessage";
import { IdentityLiveRegion, IdentityLoading, IdentityOffline } from "./IdentityStates";

export type AccountContactResult =
  | { kind: "state"; state: NonNullable<IdentityContactChangeResult["state"]> }
  | { kind: "failed"; outcome: IdentityOutcome };

interface AccountContactViewProps {
  online: boolean;
  submitting: boolean;
  result: AccountContactResult | null;
  onStart: (channel: IdentityContactChannel, newContact: string, oldChannelLost: boolean) => void;
  /** The caller's open change, when one exists. */
  change?: IdentityContactChange | null;
  loading?: boolean;
  onProveOld?: (code: string) => void;
  /** newContact is passed only when the page no longer holds it in memory. */
  onProveNew?: (code: string, newContact?: string) => void;
  /** False after a reload: the new contact must be typed again (never stored). */
  newContactKnown?: boolean;
  onCancel?: () => void;
  onReload?: () => void;
}

const C = IDENTITY_COPY.contact;

/** Copy for the ceremony steps that the shared copy file does not carry. */
const STEP_COPY = {
  newContactEmail: "New email address",
  newContactPhone: "New phone number (with country code, for example +254...)",
  oldLost: "I can't get messages on my current contact",
  oldCode: "Code sent to your current contact",
  newCode: "Code sent to your new contact",
  confirm: "Confirm code",
  finish: "Finish change",
  cancel: "Cancel change",
  operatorPending:
    "Your school will call you back on the number in your school agreement to confirm it is you.",
  secondAdmin: "A second school administrator will also confirm the change.",
  newPending: "Now enter the code we sent to your new contact.",
  finishing: "Your contact change is being finished. Enter the code again to finish.",
  ended: "This contact change ended. You can start a new one.",
  proofRefused: "That code or contact could not be confirmed. Check it and try again.",
  tooMany: "Too many codes were sent. Wait a few minutes, then try again.",
} as const;

const STATE_COPY: Readonly<Record<NonNullable<IdentityContactChangeResult["state"]>, string>> = {
  proof_pending: C.proofPending,
  disputed: C.disputed,
  completed: C.completed,
  ended: STEP_COPY.ended,
};

const OPEN_STATES = new Set(["open", "old_proven", "new_proven"]);

function CodeForm({
  label,
  action,
  disabled,
  onSubmit,
}: {
  label: string;
  action: string;
  disabled: boolean;
  onSubmit: (code: string) => void;
}) {
  const [code, setCode] = useState("");
  const valid = /^[0-9]{6}$/.test(code);
  const handle = (event: FormEvent) => {
    event.preventDefault();
    if (!disabled && valid) onSubmit(code);
  };
  return (
    <Box component="form" noValidate onSubmit={handle} aria-label={label}>
      <Stack spacing={2} direction={{ xs: "column", sm: "row" }} alignItems={{ sm: "flex-start" }}>
        <TextField
          label={label}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, "").slice(0, 6))}
          slotProps={{ htmlInput: { inputMode: "numeric", autoComplete: "one-time-code" } }}
        />
        <Button type="submit" variant="contained" disabled={disabled || !valid} sx={IDENTITY_TARGET_SX}>
          {action}
        </Button>
      </Stack>
    </Box>
  );
}

function FailureMessage({ outcome, onRetry, onReload }: {
  outcome: IdentityOutcome;
  onRetry?: () => void;
  onReload?: () => void;
}) {
  if (outcome.kind === "proof_refused") {
    return <Alert severity="error" role="alert">{STEP_COPY.proofRefused}</Alert>;
  }
  if (outcome.kind === "quota") {
    return <Alert severity="warning" role="alert">{STEP_COPY.tooMany}</Alert>;
  }
  return <IdentityOutcomeMessage outcome={outcome} onRetry={onRetry} onReload={onReload} />;
}

function OpenChangeSteps({ change, busy, askContact, onProveOld, onProveNew, onCancel }: {
  change: IdentityContactChange;
  busy: boolean;
  askContact: boolean;
  onProveOld?: (code: string) => void;
  onProveNew?: (code: string, newContact?: string) => void;
  onCancel?: () => void;
}) {
  const [contact, setContact] = useState("");
  const cancellable = change.state === "open" || change.state === "old_proven";
  const newLeg = change.state === "old_proven" || change.state === "new_proven";
  const blocked = busy || !onProveNew || (askContact && contact.trim() === "");
  const proveNew = (code: string) => onProveNew?.(code, askContact ? contact.trim() : undefined);
  return (
    <Stack spacing={2}>
      {change.state === "open" && change.old_proof_method === "code" ? (
        <CodeForm label={STEP_COPY.oldCode} action={STEP_COPY.confirm} disabled={busy || !onProveOld}
          onSubmit={(code) => onProveOld?.(code)} />
      ) : null}
      {change.state === "open" && change.old_proof_method === "operator_assisted" ? (
        <Alert severity="info">
          {STEP_COPY.operatorPending}
          {change.awaiting_second_administrator ? ` ${STEP_COPY.secondAdmin}` : null}
        </Alert>
      ) : null}
      {newLeg ? (
        <>
          <Typography>
            {change.state === "old_proven" ? STEP_COPY.newPending : STEP_COPY.finishing}
          </Typography>
          {askContact ? (
            <TextField
              label={change.channel === "email" ? STEP_COPY.newContactEmail : STEP_COPY.newContactPhone}
              type={change.channel === "email" ? "email" : "tel"}
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              slotProps={{ htmlInput: { maxLength: 254, autoComplete: "off" } }}
            />
          ) : null}
          <CodeForm
            label={STEP_COPY.newCode}
            action={change.state === "old_proven" ? STEP_COPY.confirm : STEP_COPY.finish}
            disabled={blocked}
            onSubmit={proveNew}
          />
        </>
      ) : null}
      {cancellable && onCancel ? (
        <Box>
          <Button variant="outlined" onClick={onCancel} disabled={busy} sx={IDENTITY_TARGET_SX}>
            {STEP_COPY.cancel}
          </Button>
        </Box>
      ) : null}
    </Stack>
  );
}

export function AccountContactView({
  online, submitting, result, onStart, change = null, loading = false,
  onProveOld, onProveNew, newContactKnown = true, onCancel, onReload,
}: AccountContactViewProps) {
  const [channel, setChannel] = useState<IdentityContactChannel>("phone");
  const [newContact, setNewContact] = useState("");
  const [oldLost, setOldLost] = useState(false);
  const busy = !online || submitting;
  const start = () => onStart(channel, newContact.trim(), oldLost);
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!busy) start();
  };
  const statusMessage = result?.kind === "state" ? STATE_COPY[result.state] : "";
  const open = change !== null && OPEN_STATES.has(change.state);

  return (
    <Paper component="section" aria-labelledby="identity-contact-title" sx={{ p: { xs: 2, sm: 3 } }}>
      <Stack spacing={2}>
        <Typography id="identity-contact-title" variant="h5" component="h1">
          {C.title}
        </Typography>
        {!online ? <IdentityOffline /> : null}
        <Box component="section" aria-labelledby="identity-contact-steps">
          <Typography id="identity-contact-steps" variant="h6" component="h2">
            {C.stepsTitle}
          </Typography>
          <Box component="ol" sx={{ pl: 3, my: 1 }}>
            <li>{C.stepOne}</li>
            <li>{C.stepTwo}</li>
            <li>{C.stepThree}</li>
          </Box>
        </Box>
        {loading ? <IdentityLoading /> : null}
        {result?.kind === "failed" ? (
          <FailureMessage outcome={result.outcome} onRetry={online && !open ? start : undefined}
            onReload={onReload} />
        ) : null}
        {!loading && open && change ? (
          <OpenChangeSteps change={change} busy={busy} askContact={!newContactKnown}
            onProveOld={onProveOld} onProveNew={onProveNew} onCancel={onCancel} />
        ) : null}
        {!loading && !open ? (
          <Box component="form" noValidate onSubmit={handleSubmit} aria-labelledby="identity-contact-title">
            <Stack spacing={2}>
              <TextField
                select
                label={C.channel}
                value={channel}
                onChange={(e) => setChannel(e.target.value as IdentityContactChannel)}
                slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
              >
                <option value="phone">{C.phone}</option>
                <option value="email">{C.email}</option>
              </TextField>
              <TextField
                label={channel === "email" ? STEP_COPY.newContactEmail : STEP_COPY.newContactPhone}
                type={channel === "email" ? "email" : "tel"}
                value={newContact}
                onChange={(e) => setNewContact(e.target.value)}
                slotProps={{ htmlInput: { maxLength: 254, autoComplete: "off" } }}
              />
              <FormControlLabel
                control={<Checkbox checked={oldLost} onChange={(e) => setOldLost(e.target.checked)} />}
                label={STEP_COPY.oldLost}
              />
              <Box>
                <Button
                  type="submit"
                  variant="contained"
                  disabled={busy || newContact.trim() === ""}
                  sx={IDENTITY_TARGET_SX}
                >
                  {C.start}
                </Button>
              </Box>
            </Stack>
          </Box>
        ) : null}
        <Box component="section" aria-labelledby="identity-contact-status">
          <Typography id="identity-contact-status" variant="h6" component="h2">
            {C.statusTitle}
          </Typography>
          <IdentityLiveRegion
            message={statusMessage}
            tone={result?.kind === "state" && result.state === "completed" ? "success" : "info"}
          />
        </Box>
      </Stack>
    </Paper>
  );
}
