/**
 * Narrow and Revoke dialogs (FEATURE-30 US-30.4, US-30.5). Each takes an
 * effective time (a native, keyboard-operable picker; empty means now) and
 * previews what stops working before anything is sent. Both send the version
 * the caller read, so a racing reinstatement or revocation comes back as a
 * typed version conflict instead of silently winning. Revoke is never shown
 * disabled; narrowing is off in V1 and the server says so by code.
 */
import { useState } from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import FormControlLabel from "@mui/material/FormControlLabel";
import FormGroup from "@mui/material/FormGroup";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import {
  type AccessGrant,
  correlationId,
  errorCode,
  narrowGrant,
  operationLabel,
  refusalMessage,
  revokeGrant,
  toIsoInstant,
} from "./accessCapabilities";

export type GrantChangeMode = "narrow" | "revoke";

export const VERSION_CONFLICT = "ACCESS.GRANT.VERSION_CONFLICT";

/** What stops working at the boundary, in plain words. */
export function stopPreview(removed: string[], effectiveLocal: string): string {
  if (removed.length === 0) return "Choose at least one thing to remove.";
  const when = effectiveLocal ? `From ${new Date(effectiveLocal).toLocaleString()}` : "From now";
  return `${when}, this person will no longer be able to: ${removed.map(operationLabel).join(", ")} at this school. Their other access and their history stay.`;
}

export interface GrantNarrowRevokeDialogProps {
  mode: GrantChangeMode;
  grant: AccessGrant;
  open: boolean;
  onClose: () => void;
  onDone: () => void;
}

export function GrantNarrowRevokeDialog({ mode, grant, open, onClose, onDone }: GrantNarrowRevokeDialogProps) {
  const online = useOnlineStatus();
  const [intentId, setIntentId] = useState(() => crypto.randomUUID());
  const [effective, setEffective] = useState("");
  const [keep, setKeep] = useState<string[]>(grant.operations);
  const [reason, setReason] = useState("");
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState<{ message: string; correlation: string | null; conflict: boolean } | null>(null);

  const removed = mode === "revoke" ? grant.operations : grant.operations.filter((op) => !keep.includes(op));
  const narrowReady = keep.length > 0 && removed.length > 0;
  const title = mode === "revoke" ? "Remove access" : "Narrow access";

  const toggle = (op: string) =>
    setKeep((k) => (k.includes(op) ? k.filter((o) => o !== op) : [...k, op]));

  const submit = async () => {
    if (!online) {
      setFailure({ message: "Access changes need a connection.", correlation: null, conflict: false });
      return;
    }
    if (sending || (mode === "narrow" && !narrowReady)) return;
    setSending(true);
    setFailure(null);
    const base = {
      intent_id: intentId,
      expected_version: grant.version,
      effective_at: toIsoInstant(effective),
      ...(reason.trim() ? { reason: reason.trim() } : {}),
    };
    try {
      if (mode === "revoke") await revokeGrant(grant.id, base);
      else await narrowGrant(grant.id, { ...base, operations: keep });
      setIntentId(crypto.randomUUID());
      onDone();
    } catch (error) {
      const lost = !(error as { response?: unknown })?.response;
      if (!lost) setIntentId(crypto.randomUUID());
      setFailure({
        message: lost
          ? "We could not confirm the change. Send again: the same request is applied at most once."
          : refusalMessage(error),
        correlation: correlationId(error),
        conflict: errorCode(error) === VERSION_CONFLICT,
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} aria-labelledby="grant-change-title" fullWidth maxWidth="sm">
      <DialogTitle id="grant-change-title">{title}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {!online && <Alert severity="warning">Access changes need a connection.</Alert>}
          {mode === "narrow" && (
            <FormGroup aria-label="Access to keep">
              <Typography variant="body2">Keep only what this person still needs. Narrowing never adds access.</Typography>
              {grant.operations.map((op) => (
                <FormControlLabel
                  key={op}
                  control={<Checkbox checked={keep.includes(op)} onChange={() => toggle(op)} />}
                  label={`${operationLabel(op)} (${op})`}
                />
              ))}
            </FormGroup>
          )}
          <TextField
            label="Takes effect"
            type="datetime-local"
            value={effective}
            onChange={(e) => setEffective(e.target.value)}
            InputLabelProps={{ shrink: true }}
            helperText="Empty or past means now"
          />
          <TextField
            label="Reason (optional)"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            inputProps={{ maxLength: 500 }}
          />
          <Typography variant="body2" aria-live="polite" data-testid="grant-stop-preview">
            {stopPreview(removed, effective)}
          </Typography>
          {failure && (
            <Alert severity={failure.conflict ? "warning" : "error"} role="alert">
              {failure.message}
              {failure.correlation ? ` Reference: ${failure.correlation}` : ""}
            </Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        {mode === "revoke" ? (
          <Button variant="contained" color="error" onClick={() => { void submit(); }}>
            Remove access
          </Button>
        ) : (
          <Button variant="contained" onClick={() => { void submit(); }} disabled={!narrowReady || sending}>
            Narrow access
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}

export default GrantNarrowRevokeDialog;
