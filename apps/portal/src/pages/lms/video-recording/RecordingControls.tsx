/**
 * Host recording controls (feature 72 FR-004 / US-72.4).
 * Off by default; consent state shown; a prominent emergency stop; a
 * persistent "recording" notice with a live-region announcement. The server
 * decides every transition: this screen never assumes recording is allowed.
 * Online-only (no offline portion for any video operation).
 */
import { useRef, useState } from "react";
import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import FiberManualRecordIcon from "@mui/icons-material/FiberManualRecord";
import StopCircleIcon from "@mui/icons-material/StopCircle";
import ReportIcon from "@mui/icons-material/Report";
import {
  REQUIREMENT_LABELS,
  newIntentId,
  postRecordingAction,
  toRecordingRefusal,
  type RecordingAction,
  type RecordingRefusal,
  type RecordingStateView,
} from "./videoRecordingApi";

export interface RecordingControlsProps {
  lessonId: string;
}

const STATE_LABEL: Record<RecordingStateView["state"], string> = {
  off: "Recording is off",
  recording: "Recording in progress",
  stopped: "Recording stopped",
  emergency_stopped: "Recording emergency-stopped",
  quarantined: "Recording held in quarantine (processing)",
  released: "Recording released",
};

const CONSENT_LABEL: Record<RecordingStateView["consent"]["state"] | "unknown", string> = {
  unknown: "Consent state not yet confirmed",
  none: "No consent or lawful-purpose grant",
  granted: "Consent / lawful-purpose grant on record",
  withdrawn: "Consent withdrawn",
};

function refusalMessage(refusal: RecordingRefusal): string {
  switch (refusal.kind) {
    case "not_authorized":
      return "Recording is not available for this lesson.";
    case "not_found":
      return "This lesson is not available.";
    case "conflict":
      return "The recording changed at the same time. Check the state and try again.";
    default:
      return "Something went wrong. The recording state was not changed by this screen.";
  }
}

export function RecordingControls({ lessonId }: RecordingControlsProps) {
  const [view, setView] = useState<RecordingStateView | null>(null);
  const [pending, setPending] = useState<RecordingAction | null>(null);
  const [refusal, setRefusal] = useState<RecordingRefusal | null>(null);
  const [reason, setReason] = useState("");
  const [announcement, setAnnouncement] = useState("Recording is off");
  // One intent per user action, reused if the same action is retried.
  const intents = useRef<Partial<Record<RecordingAction, string>>>({});

  const state = view?.state ?? "off";
  const active = view?.notice_active === true;
  const consent = view?.consent.state ?? "unknown";

  async function run(action: RecordingAction) {
    const intentId = intents.current[action] ?? newIntentId();
    intents.current[action] = intentId;
    setPending(action);
    setRefusal(null);
    try {
      const next = await postRecordingAction(lessonId, action, intentId, reason);
      setView(next);
      setAnnouncement(STATE_LABEL[next.state]);
      delete intents.current[action];
    } catch (error) {
      const r = toRecordingRefusal(error);
      setRefusal(r);
      setAnnouncement(refusalMessage(r));
      if (r.kind !== "error") delete intents.current[action];
    } finally {
      setPending(null);
    }
  }

  return (
    <Paper variant="outlined" sx={{ p: 2 }} aria-labelledby="recording-controls-title">
      <Box role="status" aria-live="assertive" aria-atomic="true" sx={visuallyHidden}>
        {announcement}
      </Box>

      {active && (
        <Alert
          severity="error"
          icon={<FiberManualRecordIcon />}
          sx={{ mb: 2, fontWeight: 600 }}
          data-testid="recording-notice"
        >
          <AlertTitle>Recording</AlertTitle>
          This lesson is being recorded. Every participant sees this notice.
        </Alert>
      )}

      <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "center" }} sx={{ mb: 2 }}>
        <Typography id="recording-controls-title" variant="h6" component="h2" sx={{ flexGrow: 1 }}>
          Lesson recording
        </Typography>
        <Chip label={STATE_LABEL[state]} color={active ? "error" : "default"} />
        <Chip label={CONSENT_LABEL[consent]} variant="outlined" color={consent === "granted" ? "success" : "default"} />
      </Stack>

      {view?.quarantined && (
        <Alert severity="info" sx={{ mb: 2 }}>
          Recorded material stays in quarantine until the content publication flow releases it. It is not available to
          learners, including learners who were absent.
        </Alert>
      )}

      {refusal && (
        <Alert severity={refusal.kind === "not_authorized" ? "warning" : "error"} sx={{ mb: 2 }}>
          {refusalMessage(refusal)}
          {refusal.missing.length > 0 && (
            <Box component="ul" sx={{ m: 0, mt: 1, pl: 3 }}>
              {refusal.missing.map((m) => (
                <li key={m}>{REQUIREMENT_LABELS[m] ?? m}</li>
              ))}
            </Box>
          )}
        </Alert>
      )}

      <TextField
        label="Reason (for stop or withdrawal)"
        value={reason}
        onChange={(e) => setReason(e.target.value.slice(0, 500))}
        size="small"
        fullWidth
        sx={{ mb: 2 }}
        slotProps={{ htmlInput: { maxLength: 500 } }}
      />

      <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
        <Button
          variant="contained"
          color="error"
          size="large"
          startIcon={<ReportIcon />}
          onClick={() => { void run("emergency-stop"); }}
          disabled={pending === "emergency-stop"}
          sx={{ fontWeight: 700, minHeight: 48 }}
        >
          Emergency stop
        </Button>
        <Button
          variant="outlined"
          startIcon={<FiberManualRecordIcon />}
          onClick={() => { void run("start"); }}
          disabled={pending !== null || active}
          sx={{ minHeight: 48 }}
        >
          {pending === "start" ? "Starting…" : "Start recording"}
        </Button>
        <Button
          variant="outlined"
          startIcon={<StopCircleIcon />}
          onClick={() => { void run("stop"); }}
          disabled={pending !== null || !active}
          sx={{ minHeight: 48 }}
        >
          Stop recording
        </Button>
        <Button
          variant="text"
          color="warning"
          onClick={() => { void run("withdraw"); }}
          disabled={pending !== null}
          sx={{ minHeight: 48 }}
        >
          Withdraw consent
        </Button>
      </Stack>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
        Recording needs a current consent or lawful-purpose grant, a participant notice, minor protection, retention
        approval and captions or a transcript. Withdrawing consent stops any recording immediately.
      </Typography>
    </Paper>
  );
}

const visuallyHidden = {
  position: "absolute",
  width: 1,
  height: 1,
  p: 0,
  m: -1,
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
  border: 0,
} as const;

export default RecordingControls;
