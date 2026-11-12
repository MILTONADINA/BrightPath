import { useEffect, useMemo, useState } from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import TextField from "@mui/material/TextField";
import {
  MANIFEST_DIGEST_PATTERN,
  type ReleaseActivationState,
  type ReleaseTransitionRequest,
} from "./releaseActivationApi";
import {
  RELEASE_STATE_PRESENTATION,
  RELEASE_TRANSITION_VERB,
  isIrreversibleTransition,
} from "./releaseActivationPresentation";

interface Props {
  open: boolean;
  toState: ReleaseActivationState | null;
  manifestDigest: string;
  /** Only staging a NEW manifest version names its digest; others act on the current one. */
  digestEditable: boolean;
  submitting: boolean;
  errorMessage: string | null;
  onCancel: () => void;
  onSubmit: (request: ReleaseTransitionRequest) => void;
}

function newIntentId(): string {
  return globalThis.crypto.randomUUID();
}

/**
 * Confirmation for one transition. The intent id is created once per opening,
 * so a retry after a lost response replays the same committed transition
 * instead of applying a second one.
 */
export function ReleaseTransitionDialog({
  open,
  toState,
  manifestDigest,
  digestEditable,
  submitting,
  errorMessage,
  onCancel,
  onSubmit,
}: Props) {
  const [receiptRef, setReceiptRef] = useState("");
  const [digest, setDigest] = useState(manifestDigest);
  const intentId = useMemo(() => (open ? newIntentId() : ""), [open]);

  useEffect(() => {
    if (open) {
      setReceiptRef("");
      setDigest(manifestDigest);
    }
  }, [open, manifestDigest]);

  if (!toState) return null;
  const verb = RELEASE_TRANSITION_VERB[toState];
  const digestValid = MANIFEST_DIGEST_PATTERN.test(digest);
  const canSubmit = digestValid && receiptRef.trim().length > 0 && !submitting;

  return (
    <Dialog open={open} onClose={submitting ? undefined : onCancel} fullWidth maxWidth="sm">
      <DialogTitle>
        {verb}: {RELEASE_STATE_PRESENTATION[toState].label}
      </DialogTitle>
      <DialogContent>
        <DialogContentText sx={{ mb: 2 }}>
          The transition and its receipt commit together. If it fails, the last committed state
          stays in place.
          {isIrreversibleTransition(toState) &&
            " This is terminal for this manifest version and cannot be undone."}
        </DialogContentText>
        <TextField
          label="Manifest digest"
          value={digest}
          onChange={(event) => setDigest(event.target.value.trim())}
          disabled={!digestEditable}
          error={digest.length > 0 && !digestValid}
          helperText="sha256: followed by 64 lowercase hex characters"
          fullWidth
          margin="dense"
        />
        <TextField
          label="Signed receipt reference"
          value={receiptRef}
          onChange={(event) => setReceiptRef(event.target.value)}
          helperText="Reference to the signed transition receipt from the release authority"
          fullWidth
          margin="dense"
          required
          inputProps={{ maxLength: 512 }}
        />
        {errorMessage && (
          <Alert severity="error" role="alert" sx={{ mt: 2 }}>
            {errorMessage}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel} disabled={submitting} sx={{ minHeight: 48 }}>
          Cancel
        </Button>
        <Button
          variant="contained"
          color={isIrreversibleTransition(toState) ? "error" : "primary"}
          disabled={!canSubmit}
          sx={{ minHeight: 48 }}
          onClick={() =>
            onSubmit({
              to_state: toState,
              manifest_digest: digest,
              receipt_ref: receiptRef.trim(),
              intent_id: intentId,
            })
          }
        >
          {submitting ? "Submitting..." : verb}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
