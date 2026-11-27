/**
 * US-87.1: per-mode activation status. Each mode is shown and decided on its
 * own; approving written never implies any other mode. A mode with no
 * activation row is shown as not approved (deny by default).
 */
import { useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import BlockIcon from "@mui/icons-material/Block";
import HourglassEmptyIcon from "@mui/icons-material/HourglassEmpty";
import {
  EXAM_MODES,
  latestModeStatus,
  useExamModeActivations,
  useSetExamMode,
} from "@/lib/api/tertiary-exams-core";
import type { ExamMode } from "@/lib/api/tertiary-exams-core";
import { ExamsNavTabs } from "./ExamsNavTabs";
import { ExamMutationResult, ExamOnlineOnlyNotice, ExamQueryState } from "./ExamStates";

export const EXAM_MODE_LABELS: Record<ExamMode, string> = {
  written: "Written",
  practical: "Practical",
  oral: "Oral",
  competency: "Competency",
  external: "External",
  digital: "Digital",
  take_home: "Take-home",
};

export function ModeStatusBadge({ status }: { status: "approved" | "withdrawn" | "not_approved" }) {
  if (status === "approved") {
    return <Chip icon={<CheckCircleIcon />} label="Approved" color="success" variant="outlined" />;
  }
  if (status === "withdrawn") {
    return <Chip icon={<BlockIcon />} label="Withdrawn" variant="outlined" />;
  }
  return <Chip icon={<HourglassEmptyIcon />} label="Not approved" variant="outlined" />;
}

interface PendingDecision {
  mode: ExamMode;
  decision: "approve" | "withdraw";
}

export default function ExamModesPage() {
  const modes = useExamModeActivations();
  const setMode = useSetExamMode();
  const [pending, setPending] = useState<PendingDecision | null>(null);
  const [authorityRef, setAuthorityRef] = useState("");
  const [reason, setReason] = useState("");
  const [success, setSuccess] = useState<string | null>(null);

  const rows = modes.data ?? [];

  const open = (mode: ExamMode, decision: "approve" | "withdraw") => {
    setMode.newAction();
    setMode.reset();
    setSuccess(null);
    setAuthorityRef("");
    setReason("");
    setPending({ mode, decision });
  };

  const submit = () => {
    if (!pending) return;
    setMode.mutate(
      {
        exam_mode: pending.mode,
        decision: pending.decision,
        authority_ref: authorityRef.trim(),
        reason: reason.trim(),
      },
      {
        onSuccess: () => {
          setSuccess(
            `${EXAM_MODE_LABELS[pending.mode]} exams: ${pending.decision === "approve" ? "approved" : "withdrawn"}. Other modes are unchanged.`,
          );
          setPending(null);
        },
      },
    );
  };

  const canSubmit = authorityRef.trim().length > 0 && reason.trim().length > 0 && !setMode.isPending;

  return (
    <Box component="main" sx={{ p: { xs: 2, md: 3 } }}>
      <Typography variant="h4" component="h1" sx={{ mb: 1 }}>
        Exam modes
      </Typography>
      <ExamsNavTabs title="Modes" />
      <ExamOnlineOnlyNotice />
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Each mode is approved on its own. Approving one mode never allows a sitting in another mode.
      </Typography>
      <ExamMutationResult error={pending ? null : setMode.error} success={success} />
      <ExamQueryState isLoading={modes.isLoading} error={modes.error} onRetry={() => { void modes.refetch(); }}>
        <Stack component="ul" spacing={1} sx={{ listStyle: "none", p: 0, m: 0 }} aria-label="Exam modes">
          {EXAM_MODES.map((mode) => {
            const { status, row } = latestModeStatus(rows, mode);
            return (
              <Paper component="li" key={mode} variant="outlined" sx={{ p: 2 }} data-testid={`exam-mode-${mode}`}>
                <Stack
                  direction={{ xs: "column", sm: "row" }}
                  spacing={2}
                  sx={{ alignItems: { sm: "center" }, justifyContent: "space-between" }}
                >
                  <Box>
                    <Typography variant="subtitle1" component="h2">
                      {EXAM_MODE_LABELS[mode]}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {row ? `Version ${row.activation_version}. Reason: ${row.reason}` : "No decision recorded."}
                    </Typography>
                  </Box>
                  <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap" }}>
                    <ModeStatusBadge status={status} />
                    {status === "approved" ? (
                      <Button variant="outlined" onClick={() => open(mode, "withdraw")} sx={{ minHeight: 48 }}>
                        Withdraw
                      </Button>
                    ) : (
                      <Button variant="contained" onClick={() => open(mode, "approve")} sx={{ minHeight: 48 }}>
                        Approve
                      </Button>
                    )}
                  </Stack>
                </Stack>
              </Paper>
            );
          })}
        </Stack>
      </ExamQueryState>

      <Dialog open={pending !== null} onClose={() => setPending(null)} fullWidth maxWidth="sm">
        <DialogTitle>
          {pending
            ? `${pending.decision === "approve" ? "Approve" : "Withdraw"} ${EXAM_MODE_LABELS[pending.mode]} exams`
            : ""}
        </DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ mb: 2 }}>
            This changes only this mode. Its own authority, integrity, accommodation, custody and recovery
            rules still apply before any sitting can run.
          </Typography>
          <Stack spacing={2}>
            <TextField
              label="Approval reference"
              helperText="Policy or minute reference that authorises this decision"
              value={authorityRef}
              onChange={(event) => setAuthorityRef(event.target.value)}
              slotProps={{ htmlInput: { maxLength: 200 } }}
              required
            />
            <TextField
              label="Reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              slotProps={{ htmlInput: { maxLength: 500 } }}
              multiline
              minRows={2}
              required
            />
          </Stack>
          <ExamMutationResult error={setMode.error} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPending(null)} sx={{ minHeight: 48 }}>
            Close
          </Button>
          <Button variant="contained" onClick={submit} disabled={!canSubmit} sx={{ minHeight: 48 }}>
            Record decision
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
