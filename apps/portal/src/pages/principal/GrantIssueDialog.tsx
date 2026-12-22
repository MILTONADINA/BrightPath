/**
 * Grant dialog (FEATURE-30 US-30.3). Lists only the operations the server says
 * the caller may delegate at this school: anything else is absent, never shown
 * disabled. The server derives the ceiling again on submit; this dialog never
 * decides authority. One intent id is kept for the life of the dialog, so a
 * retry after a lost response returns the same grant instead of a second one.
 */
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import FormControlLabel from "@mui/material/FormControlLabel";
import FormGroup from "@mui/material/FormGroup";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import {
  correlationId,
  type DelegableSet,
  getDelegable,
  issueGrant,
  operationLabel,
  refusalMessage,
  toIsoInstant,
  isUnconfirmedChange,
} from "./accessCapabilities";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Unique delegable operation ids, in a stable order. */
function delegableOperationIds(set: DelegableSet | undefined): string[] {
  return [...new Set((set?.operations ?? []).map((o) => o.operationId))].sort();
}

/** The resulting scope in plain words, shown before the grant is sent. */
function grantScopeSentence(operations: string[], from?: string, to?: string): string {
  if (operations.length === 0) return "Choose at least one thing this person may do.";
  const what = operations.map(operationLabel).join(", ");
  const start = from ? `from ${new Date(from).toLocaleString()}` : "from now";
  const end = to ? `until ${new Date(to).toLocaleString()}` : "until the access is removed";
  return `They will be able to: ${what}. At this school only, ${start} ${end}. Nothing applies to other schools.`;
}

export interface GrantIssueDialogProps {
  open: boolean;
  organizationId: string;
  principalId?: string;
  onClose: () => void;
  onIssued: () => void;
}

export function GrantIssueDialog({ open, organizationId, principalId, onClose, onIssued }: GrantIssueDialogProps) {
  const online = useOnlineStatus();
  const [intentId, setIntentId] = useState(() => crypto.randomUUID());
  const [target, setTarget] = useState(principalId ?? "");
  const [selected, setSelected] = useState<string[]>([]);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState<{ message: string; correlation: string | null } | null>(null);

  const delegable = useQuery({
    queryKey: ["access-delegable", organizationId],
    enabled: open && Boolean(organizationId),
    staleTime: 0,
    retry: false,
    queryFn: () => getDelegable(organizationId),
  });
  const offered = useMemo(() => delegableOperationIds(delegable.data), [delegable.data]);
  const chosen = selected.filter((op) => offered.includes(op));
  const mfaRequired = (delegable.data?.operations ?? []).some(
    (o) => chosen.includes(o.operationId) && o.mfaCondition === "REQUIRED",
  );
  const ready = UUID.test(target.trim()) && chosen.length > 0;

  const toggle = (op: string) =>
    setSelected((s) => (s.includes(op) ? s.filter((o) => o !== op) : [...s, op]));

  const submit = async () => {
    if (!online) {
      setFailure({ message: "Access changes need a connection.", correlation: null });
      return;
    }
    if (!delegable.data || !ready) return;
    setSending(true);
    setFailure(null);
    try {
      await issueGrant({
        intent_id: intentId,
        principal_id: target.trim(),
        organization_id: organizationId,
        operations: chosen,
        mfa_condition: mfaRequired ? "REQUIRED" : "NONE",
        effective_from: toIsoInstant(from),
        effective_to: toIsoInstant(to),
        grantor_authority_stamp: delegable.data.authorityStamp,
      });
      setIntentId(crypto.randomUUID());
      setSelected([]);
      onIssued();
    } catch (error) {
      const lost = isUnconfirmedChange(error);
      // A typed refusal created nothing, so a corrected request is a new intent;
      // no answer, a 408 or an uncoded 5xx keeps the intent so a resend cannot
      // create a second grant (INV-VERIFY-191).
      if (!lost) setIntentId(crypto.randomUUID());
      setFailure({
        message: lost
          ? "We could not confirm the grant. Send again: the same request cannot create a second grant."
          : refusalMessage(error),
        correlation: correlationId(error),
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} aria-labelledby="grant-issue-title" fullWidth maxWidth="sm">
      <DialogTitle id="grant-issue-title">Grant access</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {!online && <Alert severity="warning">Access changes need a connection.</Alert>}
          <TextField
            label="Person (user id)"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            disabled={Boolean(principalId)}
            inputProps={{ "aria-describedby": "grant-target-help" }}
            helperText="The person who receives the access. You cannot grant access to yourself."
            FormHelperTextProps={{ id: "grant-target-help" }}
          />
          {delegable.isLoading ? (
            <Skeleton variant="rectangular" height={96} aria-label="Loading what you can grant" />
          ) : delegable.isError ? (
            <Alert severity="error">{refusalMessage(delegable.error)}</Alert>
          ) : offered.length === 0 ? (
            <Alert severity="info">You have no access you are allowed to grant at this school.</Alert>
          ) : (
            <FormGroup aria-label="Access you may grant">
              <Typography variant="body2">You can grant only what you can do yourself.</Typography>
              {offered.map((op) => (
                <FormControlLabel
                  key={op}
                  control={<Checkbox checked={chosen.includes(op)} onChange={() => toggle(op)} />}
                  label={`${operationLabel(op)} (${op})`}
                />
              ))}
            </FormGroup>
          )}
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
            <TextField
              label="Starts"
              type="datetime-local"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              InputLabelProps={{ shrink: true }}
              helperText="Empty means now"
            />
            <TextField
              label="Ends"
              type="datetime-local"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              InputLabelProps={{ shrink: true }}
              helperText="Empty means until removed"
            />
          </Stack>
          <Typography variant="body2" aria-live="polite" data-testid="grant-scope-sentence">
            {grantScopeSentence(chosen, from || undefined, to || undefined)}
          </Typography>
          {mfaRequired && (
            <Typography variant="body2">This access needs a fresh second-factor check each time it is used.</Typography>
          )}
          {failure && (
            <Alert severity="error" role="alert">
              {failure.message}
              {failure.correlation ? ` Reference: ${failure.correlation}` : ""}
            </Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={() => { void submit(); }} disabled={!ready || sending}>
          Grant access
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default GrantIssueDialog;
