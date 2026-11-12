import { useEffect, useState } from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import TextField from "@mui/material/TextField";
import { participationErrorOf } from "@/lib/api/analytics";
import { useContestParticipationIndicator } from "@/hooks/useParticipationIndicators";

const REASON_MAX = 2000;

function contestErrorMessage(error: unknown): string {
  const { status, code } = participationErrorOf(error);
  if (status === 403 || code === "CAPABILITY.NOT_GRANTED") return "You are not allowed to contest this value.";
  if (status === 404) return "This value is no longer available. Reload the indicators and try again.";
  if (code === "PARTICIPATION.CONTEST.OPEN_EXISTS") return "This value already has an open contest waiting for review.";
  if (status === 409) return "This contest could not be recorded because it conflicts with an earlier request.";
  return "The contest could not be recorded. Nothing changed. Try again.";
}

interface ParticipationContestDialogProps {
  valueId: string | null;
  onClose: () => void;
}

/**
 * "Contest" action (FR-003, US-63.1): records a contest against one indicator
 * value for human review. One intent is created when the dialog opens and is
 * reused when a response was lost, so a retry never records twice; after a
 * refusal the server answered, the next attempt gets a new intent.
 * A contest never changes marks or attendance.
 */
export function ParticipationContestDialog({ valueId, onClose }: ParticipationContestDialogProps) {
  const [reason, setReason] = useState("");
  const [intentId, setIntentId] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const contest = useContestParticipationIndicator();

  useEffect(() => {
    if (valueId) {
      setReason("");
      setDone(false);
      setIntentId(crypto.randomUUID());
      contest.reset();
    }
    // contest.reset is stable; re-run only when a new value is opened.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valueId]);

  const trimmed = reason.trim();
  const submit = () => {
    if (!valueId || !intentId || trimmed.length === 0) return;
    contest.mutate(
      { valueId, reason: trimmed, intentId },
      {
        onSuccess: () => setDone(true),
        // A refusal the server answered is final for that intent; a lost
        // response keeps the intent so the retry replays instead of doubling.
        onError: (error) => {
          if (participationErrorOf(error).status !== undefined) setIntentId(crypto.randomUUID());
        },
      },
    );
  };

  return (
    <Dialog open={valueId !== null} onClose={onClose} aria-labelledby="participation-contest-title" fullWidth maxWidth="sm">
      <DialogTitle id="participation-contest-title">Contest this value</DialogTitle>
      <DialogContent sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <DialogContentText>
          A person will review your contest. Contesting does not change marks or attendance.
        </DialogContentText>
        {done ? (
          <Alert severity="success">Contest recorded. It is waiting for review.</Alert>
        ) : (
          <TextField
            label="Reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            multiline
            minRows={3}
            required
            inputProps={{ maxLength: REASON_MAX }}
            helperText={`${reason.length}/${REASON_MAX} characters`}
          />
        )}
        {contest.isError ? <Alert severity="error">{contestErrorMessage(contest.error)}</Alert> : null}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{done ? "Close" : "Cancel"}</Button>
        {done ? null : (
          <Button variant="contained" onClick={submit} disabled={trimmed.length === 0 || contest.isPending}>
            {contest.isPending ? "Sending..." : "Send contest"}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
