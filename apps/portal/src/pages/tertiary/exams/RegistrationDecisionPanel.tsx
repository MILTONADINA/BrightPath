/**
 * US-87.3 decision panel for one exam registration: decision with a recorded
 * reason, the separate finance and accommodation indicators, and attempts.
 * A registration never carries payment or clinical fields; this panel has no
 * input for either.
 */
import { useEffect, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Divider from "@mui/material/Divider";
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import AccountBalanceOutlinedIcon from "@mui/icons-material/AccountBalanceOutlined";
import AccessibilityNewIcon from "@mui/icons-material/AccessibilityNew";
import {
  ATTEMPT_KINDS,
  REGISTRATION_DECISION_STATUSES,
  formatSchoolTime,
  registrationStatusLabel,
  slipOfferable,
  useRecordExamAttempt,
  useRecordRegistrationDecision,
} from "@/lib/api/tertiary-exams-core";
import type {
  AttemptKind,
  ExamAttempt,
  RegistrationDecisionStatus,
  TertiaryExamRegistration,
} from "@/lib/api/tertiary-exams-core";
import { RegistrationStatusChip } from "./ExamBadges";
import { ExamMutationResult } from "./ExamStates";

const ATTEMPT_LABELS: Record<AttemptKind, string> = {
  supplementary: "Supplementary",
  retake: "Retake",
  deferred: "Deferred",
};

export function SeparateAuthorityIndicators() {
  return (
    <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", gap: 1 }} aria-label="Separate decisions">
      <Chip icon={<AccountBalanceOutlinedIcon />} label="Finance: handled separately" variant="outlined" />
      <Chip icon={<AccessibilityNewIcon />} label="Accommodations: handled separately" variant="outlined" />
    </Stack>
  );
}

export function RegistrationDecisionPanel({
  registration,
  periodId,
}: {
  registration: TertiaryExamRegistration;
  periodId: string;
}) {
  const decide = useRecordRegistrationDecision(periodId);
  const attempt = useRecordExamAttempt();
  const [toStatus, setToStatus] = useState<RegistrationDecisionStatus>("approved");
  const [reason, setReason] = useState("");
  const [attemptKind, setAttemptKind] = useState<AttemptKind>("supplementary");
  const [attemptReason, setAttemptReason] = useState("");
  const [attempts, setAttempts] = useState<ExamAttempt[]>([]);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    decide.newAction();
    decide.reset();
    attempt.newAction();
    attempt.reset();
    setReason("");
    setAttemptReason("");
    setAttempts([]);
    setSuccess(null);
    // Reset only when the selected registration changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [registration.id]);

  const submitDecision = () => {
    decide.mutate(
      { registrationId: registration.id, input: { to_status: toStatus, reason: reason.trim() } },
      {
        onSuccess: () => {
          setSuccess(`Decision recorded: ${registrationStatusLabel(toStatus)}. The reason is kept with it.`);
          setReason("");
        },
      },
    );
  };

  const submitAttempt = () => {
    attempt.mutate(
      { registrationId: registration.id, input: { attempt_kind: attemptKind, reason: attemptReason.trim() } },
      {
        onSuccess: (created) => {
          setAttempts((previous) => (previous.some((a) => a.id === created.id) ? previous : [...previous, created]));
          setSuccess(`${ATTEMPT_LABELS[attemptKind]} attempt recorded. Earlier attempts are kept.`);
          setAttemptReason("");
        },
      },
    );
  };

  return (
    <Paper variant="outlined" sx={{ p: 2 }} component="section" aria-label="Registration decision">
      <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1 }}>
        <Typography variant="h6" component="h2">
          Registration
        </Typography>
        <RegistrationStatusChip status={registration.status} />
      </Stack>
      <Typography variant="body2" color="text.secondary">
        Registered {formatSchoolTime(registration.registered_instant, registration.clock_timezone)}
        {registration.period_version ? ` against period version ${registration.period_version}` : ""}.
      </Typography>
      <Box sx={{ my: 2 }}>
        <SeparateAuthorityIndicators />
      </Box>
      <Typography variant="body2" sx={{ mb: 2 }}>
        A decision here does not record attendance, absence, deferral, script custody or a result.
      </Typography>
      <ExamMutationResult error={decide.error ?? attempt.error} success={success} />

      <Divider sx={{ my: 2 }} />
      <Typography variant="subtitle1" component="h3">
        Decision
      </Typography>
      <Stack spacing={2} sx={{ mt: 1 }}>
        <TextField
          select
          label="New state"
          value={toStatus}
          onChange={(event) => setToStatus(event.target.value as RegistrationDecisionStatus)}
        >
          {REGISTRATION_DECISION_STATUSES.map((status) => (
            <MenuItem key={status} value={status}>
              {registrationStatusLabel(status)}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          label="Reason"
          helperText="Recorded with the decision"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          slotProps={{ htmlInput: { maxLength: 500 } }}
          multiline
          minRows={2}
          required
        />
        <Alert severity="info" role="note">
          Notice to the learner is not sent from this screen. Tell the learner through your usual channel.
        </Alert>
        <Box>
          <Button
            variant="contained"
            onClick={submitDecision}
            disabled={!reason.trim() || decide.isPending}
            sx={{ minHeight: 48 }}
          >
            Record decision
          </Button>
        </Box>
      </Stack>

      <Divider sx={{ my: 2 }} />
      <Typography variant="subtitle1" component="h3">
        Attempts
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        Only approved registrations can take another attempt, and only kinds your policy allows. Sending the
        same request twice records it once.
      </Typography>
      <Box component="ol" aria-label="Attempt history" sx={{ pl: 3, my: 1 }}>
        {attempts.length === 0 ? (
          <Typography component="li" variant="body2" sx={{ listStyle: "none", ml: -3 }}>
            No attempts recorded in this session. Earlier attempts are not listed on this screen yet.
          </Typography>
        ) : (
          attempts.map((item) => (
            <Typography component="li" variant="body2" key={item.id}>
              Attempt {item.attempt_no}: {ATTEMPT_LABELS[item.attempt_kind] ?? item.attempt_kind} - {item.reason}
            </Typography>
          ))
        )}
      </Box>
      <Stack spacing={2} direction={{ xs: "column", sm: "row" }} sx={{ alignItems: { sm: "flex-start" } }}>
        <TextField
          select
          label="Attempt kind"
          value={attemptKind}
          onChange={(event) => setAttemptKind(event.target.value as AttemptKind)}
          sx={{ minWidth: 180 }}
        >
          {ATTEMPT_KINDS.map((kind) => (
            <MenuItem key={kind} value={kind}>
              {ATTEMPT_LABELS[kind]}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          label="Reason"
          value={attemptReason}
          onChange={(event) => setAttemptReason(event.target.value)}
          slotProps={{ htmlInput: { maxLength: 500 } }}
          sx={{ flexGrow: 1 }}
          required
        />
        <Button
          variant="outlined"
          onClick={submitAttempt}
          disabled={!attemptReason.trim() || attempt.isPending}
          sx={{ minHeight: 48 }}
        >
          Record attempt
        </Button>
      </Stack>

      {slipOfferable(registration) ? (
        <Box sx={{ mt: 2 }}>
          <Button
            component={RouterLink}
            to={`/tertiary/exams/slips?registration=${encodeURIComponent(registration.id)}`}
            sx={{ minHeight: 48 }}
          >
            Go to exam slip
          </Button>
        </Box>
      ) : null}
    </Paper>
  );
}
