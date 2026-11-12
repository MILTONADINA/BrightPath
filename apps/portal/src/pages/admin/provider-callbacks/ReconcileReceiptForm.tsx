/**
 * Feature 55 US-55.1 - record a reconciliation outcome for one receipt.
 * Reconciliation never initiates an effect; it requires a reason, the
 * receipt version the operator reviewed (409 when stale) and one client
 * intent sent as both Idempotency-Key and intent_id. The intent stays the
 * same while the operator retries the same decision, so a retry after an
 * ambiguous failure can never record twice.
 */
import { useRef, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import FormControl from "@mui/material/FormControl";
import InputLabel from "@mui/material/InputLabel";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import {
  REASON_MAX,
  REASON_MIN,
  RECONCILE_OUTCOMES,
  newIntentId,
  type CallbackReceipt,
  type ReconcileOutcome,
} from "./provider-callbacks-api";

const OUTCOME_LABEL: Record<ReconcileOutcome, string> = {
  RECONCILED: "Reconciled (matches the provider record)",
  REJECTED_LATE: "Rejected as late",
};

export interface ReconcileReceiptFormProps {
  receipt: CallbackReceipt;
  disabled: boolean;
  submitting: boolean;
  onSubmit: (input: {
    intentId: string;
    baseVersion: number;
    outcome: ReconcileOutcome;
    reason: string;
  }) => void;
}

export function ReconcileReceiptForm({
  receipt,
  disabled,
  submitting,
  onSubmit,
}: ReconcileReceiptFormProps) {
  const [outcome, setOutcome] = useState<ReconcileOutcome>("RECONCILED");
  const [reason, setReason] = useState("");
  const [touched, setTouched] = useState(false);
  const intent = useRef<{ key: string; id: string } | null>(null);

  const trimmed = reason.trim();
  const reasonValid =
    trimmed.length >= REASON_MIN && trimmed.length <= REASON_MAX;
  const reasonError = touched && !reasonValid;

  const submit = () => {
    setTouched(true);
    if (!reasonValid || disabled || submitting) return;
    const decision = `${receipt.id}|${receipt.version}|${outcome}|${trimmed}`;
    if (!intent.current || intent.current.key !== decision) {
      intent.current = { key: decision, id: newIntentId() };
    }
    onSubmit({
      intentId: intent.current.id,
      baseVersion: receipt.version,
      outcome,
      reason: trimmed,
    });
  };

  return (
    <Box
      component="form"
      aria-label="Reconcile receipt"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      sx={{ display: "flex", flexDirection: "column", gap: 2, maxWidth: 560 }}
    >
      <Typography variant="subtitle1" component="h3">
        Reconcile
      </Typography>
      <FormControl size="small" disabled={disabled || submitting}>
        <InputLabel id="reconcile-outcome-label">Outcome</InputLabel>
        <Select
          labelId="reconcile-outcome-label"
          label="Outcome"
          value={outcome}
          onChange={(event) =>
            setOutcome(event.target.value as ReconcileOutcome)
          }
        >
          {RECONCILE_OUTCOMES.map((value) => (
            <MenuItem key={value} value={value} sx={{ minHeight: 24 }}>
              {OUTCOME_LABEL[value]}
            </MenuItem>
          ))}
        </Select>
      </FormControl>
      <TextField
        label="Reason"
        required
        multiline
        minRows={2}
        value={reason}
        disabled={disabled || submitting}
        onChange={(event) => setReason(event.target.value)}
        onBlur={() => setTouched(true)}
        error={reasonError}
        helperText={
          reasonError
            ? `Give a reason of ${REASON_MIN} to ${REASON_MAX} characters.`
            : "Recorded with the reconciliation for audit."
        }
        inputProps={{ maxLength: REASON_MAX }}
      />
      <Box>
        <Button
          type="submit"
          variant="contained"
          disabled={disabled || submitting}
          sx={{ minHeight: 24, minWidth: 24 }}
        >
          {submitting ? "Reconciling…" : "Reconcile"}
        </Button>
      </Box>
    </Box>
  );
}
