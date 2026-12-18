import { useEffect, useMemo, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import {
  newIntentId,
  retractMessage,
  versionsError,
  type MessageRetraction,
  type VersionsError,
} from "./versionsApi";
import { VersionsErrorAlert } from "./versionsShared";

/** Exact Screen Requirements copy (feature 15): must appear verbatim. */
export const RETRACT_WARNING = "Other people may already have read this.";

interface Props {
  open: boolean;
  messageId: string;
  onClose: () => void;
  onRetracted?: (result: MessageRetraction) => void;
}

/**
 * Retract confirmation. Honest about what retraction cannot do: it hides the
 * current message from permitted views, keeps prior versions as evidence, and
 * never cancels or claims to cancel an SMS, WhatsApp or push already sent.
 * The intent id is fixed per opening, so pressing Retract twice replays once.
 */
export function MessageRetractDialog({ open, messageId, onClose, onRetracted }: Props) {
  const intentId = useMemo(() => (open ? newIntentId() : ""), [open]);
  const [error, setError] = useState<VersionsError | null>(null);
  const [result, setResult] = useState<MessageRetraction | null>(null);

  useEffect(() => {
    if (open) {
      setError(null);
      setResult(null);
    }
  }, [open]);

  const retract = useMutation({
    mutationFn: () => retractMessage(messageId, intentId),
    onSuccess: (r) => {
      setError(null);
      setResult(r);
      onRetracted?.(r);
    },
    onError: (err) => setError(versionsError(err, true)),
  });

  const busy = retract.isPending;

  return (
    <Dialog
      open={open}
      onClose={busy ? undefined : onClose}
      fullWidth
      maxWidth="sm"
      aria-labelledby="retract-title"
      aria-describedby="retract-warning"
    >
      <DialogTitle id="retract-title">Retract this message?</DialogTitle>
      <DialogContent>
        <DialogContentText id="retract-warning" sx={{ fontWeight: 600 }}>
          {RETRACT_WARNING}
        </DialogContentText>
        <DialogContentText sx={{ mt: 1 }}>
          Retracting hides this message for people who have not read it. People who already read it
          still have what they read.
        </DialogContentText>
        <DialogContentText sx={{ mt: 1 }}>
          Copies already sent by SMS, WhatsApp or push notification are not cancelled. Earlier
          versions are kept as a record.
        </DialogContentText>
        <VersionsErrorAlert error={error} />
        <div aria-live="polite">
          {result && (
            <Alert severity="success" sx={{ mt: 2 }}>
              {result.replayed ? "This message was already retracted." : "Message retracted."}
              {result.evidence_held &&
                " A safeguarding or legal hold covers it, so its record is kept."}
              {result.provider_cancellation === "NOT_ATTEMPTED" &&
                " Messages already delivered by other channels were not cancelled."}
            </Alert>
          )}
        </div>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy} sx={{ minHeight: 48 }}>
          {result ? "Close" : "Cancel"}
        </Button>
        {!result && (
          <Button
            variant="contained"
            color="error"
            onClick={() => retract.mutate()}
            disabled={busy || messageId.length === 0}
            sx={{ minHeight: 48 }}
          >
            {busy ? "Retracting..." : "Retract"}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
