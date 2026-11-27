/**
 * Withdraw / supersede dialog (US-89.7, FR-016, FR-017).
 *
 * Withdraw records an immutable withdrawal fact at an explicit effective time in
 * the SCHOOL timezone, with notice and a reason, against the publication pointer
 * version last observed (`base_version`). The draft that produced the version is
 * kept. The same `intent_id` is reused on every retry of this action.
 *
 * Supersede is NOT a shortcut: a replacement becomes current only by publishing a
 * validated draft through the separate Publish operation, so this dialog offers no
 * path that could bypass validation.
 */
import { useEffect, useState } from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import FormControlLabel from "@mui/material/FormControlLabel";
import Radio from "@mui/material/Radio";
import RadioGroup from "@mui/material/RadioGroup";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import {
  buildWithdrawPayload,
  formatSchoolTime,
  isValidTimeZone,
  useWithdrawTimetableVersion,
  type TimetableVersionItem,
  type WithdrawalResult,
} from "@/hooks/useTimetablePublication";
import { FailureAlert } from "./FailureAlert";
import { versionLabel } from "./labels";

export interface WithdrawDialogProps {
  open: boolean;
  version: TimetableVersionItem | null;
  /** Publication pointer version the caller last observed, or null when unknown. */
  baseVersion: number | null;
  timezone: string | null;
  onClose: () => void;
  /** Opens the draft editor so a validated replacement can be published there. */
  onRequestSupersede?: () => void;
}

type Mode = "withdraw" | "supersede";

export function WithdrawDialog(props: WithdrawDialogProps) {
  const { open, version, baseVersion, timezone, onClose, onRequestSupersede } = props;
  const withdraw = useWithdrawTimetableVersion();
  const { reset } = withdraw;
  const [mode, setMode] = useState<Mode>("withdraw");
  const [effectiveLocal, setEffectiveLocal] = useState("");
  const [notice, setNotice] = useState("");
  const [reason, setReason] = useState("");
  const [fieldError, setFieldError] = useState<{ field: string; message: string } | null>(null);
  const [result, setResult] = useState<WithdrawalResult | null>(null);

  useEffect(() => {
    if (!open) return;
    // A newly opened dialog is a new logical action, unless this version's outcome is
    // still unknown: then the same intent and payload are kept for the retry.
    if (!withdraw.frozen || withdraw.frozen.versionId !== version?.id) {
      reset();
      setEffectiveLocal("");
      setNotice("");
      setReason("");
    }
    setResult(null);
    setFieldError(null);
    setMode("withdraw");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset only on open
  }, [open, version?.id]);

  const frozen = withdraw.frozen !== null;
  const tzKnown = isValidTimeZone(timezone);
  const locked = frozen || withdraw.pending || result !== null;

  const send = async () => {
    if (!version) return;
    setFieldError(null);
    const built = buildWithdrawPayload({
      versionId: version.id,
      baseVersion: baseVersion ?? -1,
      effectiveLocal,
      timezone: timezone ?? "",
      notice,
      reason,
    });
    // After an unknown outcome the frozen payload is resent unchanged.
    const payload = built.ok ? built.payload : withdraw.frozen;
    if (!payload) {
      if (!built.ok) setFieldError({ field: built.field, message: built.message });
      return;
    }
    try {
      setResult(await withdraw.submit(payload));
    } catch {
      // The failure is held by the intent session and rendered below.
    }
  };

  const errorFor = (field: string) =>
    fieldError?.field === field ? fieldError.message : undefined;

  return (
    <Dialog open={open} onClose={withdraw.pending ? undefined : onClose} fullWidth maxWidth="sm"
      aria-labelledby="timetable-withdraw-title">
      <DialogTitle id="timetable-withdraw-title">
        Withdraw or supersede {versionLabel(version)}
      </DialogTitle>
      <DialogContent>
        <RadioGroup row value={mode} onChange={(e) => setMode(e.target.value as Mode)}
          aria-label="Withdraw or supersede">
          <FormControlLabel value="withdraw" control={<Radio />} label="Withdraw" disabled={locked} />
          <FormControlLabel value="supersede" control={<Radio />} label="Supersede" disabled={locked} />
        </RadioGroup>

        {mode === "supersede" ? (
          <Stack spacing={2} sx={{ mt: 1 }}>
            <DialogContentText>
              A replacement timetable must be published from a validated draft. Supersede cannot
              skip validation: collisions, impossible local times and cross-school rooms keep
              the current publication in place until a validated draft is published.
            </DialogContentText>
            {onRequestSupersede ? (
              <Button variant="outlined" onClick={onRequestSupersede} sx={{ alignSelf: "flex-start" }}>
                Open drafts to validate and publish a replacement
              </Button>
            ) : null}
          </Stack>
        ) : (
          <Stack spacing={2} sx={{ mt: 1 }}>
            <DialogContentText>
              From the effective time, students and staff stop seeing{" "}
              {versionLabel(version)} and cached copies show it as withdrawn. The draft it came
              from is kept for editors and is never shown as current.
            </DialogContentText>
            {!tzKnown ? (
              <Alert severity="error">
                The school timezone is unknown, so an effective time cannot be set.
              </Alert>
            ) : null}
            <TextField
              label={`Effective time (${tzKnown ? timezone : "school timezone unknown"})`}
              type="datetime-local"
              value={effectiveLocal}
              onChange={(e) => setEffectiveLocal(e.target.value)}
              disabled={locked || !tzKnown}
              required
              error={!!errorFor("effectiveLocal")}
              helperText={errorFor("effectiveLocal") ?? "School-local time. The school's notice period applies."}
              slotProps={{ inputLabel: { shrink: true } }}
            />
            <TextField
              label="Notice to students and staff"
              value={notice}
              onChange={(e) => setNotice(e.target.value)}
              disabled={locked}
              multiline
              minRows={2}
              slotProps={{ htmlInput: { maxLength: 500 } }}
            />
            <TextField
              label="Reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              disabled={locked}
              required
              error={!!errorFor("reason")}
              helperText={errorFor("reason") ?? "Recorded with the withdrawal."}
              slotProps={{ htmlInput: { maxLength: 500 } }}
            />
            <Typography variant="body2" color="text.secondary">
              Based on publication version {baseVersion ?? "unknown"}. If the timetable changed
              since you loaded it, the withdrawal is refused and nothing changes.
            </Typography>
            {errorFor("baseVersion") ? <Alert severity="error">{errorFor("baseVersion")}</Alert> : null}
          </Stack>
        )}

        {withdraw.failure ? (
          <FailureAlert failure={withdraw.failure} onRetrySame={frozen ? () => { void send(); } : undefined}
            retryDisabled={withdraw.pending} />
        ) : null}

        {result ? (
          <Alert severity="success" role="status" sx={{ mt: 2 }}>
            {result.applied
              ? "The withdrawal is in effect."
              : `The withdrawal is recorded and takes effect ${formatSchoolTime(result.effective_at, timezone)}.`}{" "}
            {result.draft_retained
              ? "The draft is kept."
              : "No editable draft remains for this version."}
          </Alert>
        ) : null}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={withdraw.pending}>
          {result ? "Close" : "Cancel"}
        </Button>
        {mode === "withdraw" && !result ? (
          <Button
            variant="contained"
            color="warning"
            onClick={() => { void send(); }}
            disabled={withdraw.pending || !version || version.state !== "published" || (!tzKnown && !frozen)}
          >
            {frozen ? "Retry the same request" : "Withdraw"}
          </Button>
        ) : null}
      </DialogActions>
    </Dialog>
  );
}

export default WithdrawDialog;
