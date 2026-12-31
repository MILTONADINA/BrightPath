/**
 * Feature 65 / US-65.5: the authorized late-work consequence decision. It writes a
 * separate consequence record (never a penalised score on the submission). Deduction
 * points are a decimal string; the reason is 1..500 characters.
 */
import { useSingleFlightMutation } from "@/hooks/useSingleFlightMutation";
import { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import FormControlLabel from "@mui/material/FormControlLabel";
import FormLabel from "@mui/material/FormLabel";
import Radio from "@mui/material/Radio";
import RadioGroup from "@mui/material/RadioGroup";
import TextField from "@mui/material/TextField";
import type { LmsConsequence } from "@/lib/api/lmsAssignmentModel";
import { useDecideLatenessConsequence, useLmsIntent } from "@/hooks/useLmsAssignmentModel";
import { LmsErrorSummary } from "./LmsModelStates";
import { TOUCH_TARGET_SX } from "./LmsModelStates.helpers";
import { isPositiveDecimal } from "./policy-inputs";
import { LMS_REASON_MAX } from "./ExtensionRequestForm";

interface Props {
  assignmentId: string;
  factId: string;
  onCancel: () => void;
  onRecorded: (consequence: LmsConsequence) => void;
}

function consequenceProblems(decision: "none" | "deduction", points: string, reason: string): string[] {
  const problems: string[] = [];
  if (decision === "deduction" && !isPositiveDecimal(points)) problems.push("Deduction points greater than zero");
  if (!reason.trim()) problems.push("Reason is required");
  if (reason.length > LMS_REASON_MAX) problems.push(`Reason must be at most ${LMS_REASON_MAX} characters`);
  return problems;
}

export function LatenessConsequenceForm({ assignmentId, factId, onCancel, onRecorded }: Props) {
  const decide = useDecideLatenessConsequence(assignmentId);
  const send = useSingleFlightMutation(decide.mutate);
  const [intentId, renewIntent] = useLmsIntent();
  const [decision, setDecision] = useState<"none" | "deduction">("none");
  const [points, setPoints] = useState("");
  const [reason, setReason] = useState("");
  const problems = consequenceProblems(decision, points, reason);
  const describedBy = `lms-consequence-missing-${factId}`;

  const requestKey = JSON.stringify({ decision, points, reason });
  useEffect(() => {
    renewIntent();
  }, [requestKey, renewIntent]);

  const submit = () => {
    if (problems.length > 0) return;
    send(
      {
        factId,
        input: {
          intent_id: intentId,
          decision,
          ...(decision === "deduction" ? { deduction_points: points.trim() } : {}),
          reason: reason.trim(),
        },
      },
      { onSuccess: onRecorded },
    );
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2, pl: 2 }}>
      <LmsErrorSummary error={decide.error ?? null} title="The decision was not recorded" />
      <Box component="fieldset" disabled={decide.isPending} sx={{ border: 0, p: 0, m: 0 }}>
        <FormLabel component="legend">Decision</FormLabel>
        <RadioGroup row value={decision} onChange={(e) => setDecision(e.target.value as "none" | "deduction")} name={`lms-decision-${factId}`}>
          <FormControlLabel value="none" control={<Radio sx={TOUCH_TARGET_SX} />} label="No consequence" />
          <FormControlLabel value="deduction" control={<Radio sx={TOUCH_TARGET_SX} />} label="Deduction" />
        </RadioGroup>
      </Box>
      {decision === "deduction" && (
        <TextField disabled={decide.isPending}
          label="Deduction points"
          required
          value={points}
          onChange={(e) => setPoints(e.target.value.trim())}
          inputProps={{ inputMode: "decimal" }}
          sx={{ maxWidth: 240 }}
        />
      )}
      <TextField disabled={decide.isPending}
        label="Reason"
        required
        multiline
        minRows={2}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        inputProps={{ maxLength: LMS_REASON_MAX }}
        helperText={`${reason.length}/${LMS_REASON_MAX}`}
      />
      {problems.length > 0 && (
        <Box id={describedBy} role="status" component="ul" sx={{ m: 0, pl: 3 }}>
          {problems.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </Box>
      )}
      <Box sx={{ display: "flex", gap: 1 }}>
        <Button
          variant="contained"
          onClick={submit}
          disabled={problems.length > 0 || decide.isPending}
          aria-describedby={problems.length > 0 ? describedBy : undefined}
          sx={TOUCH_TARGET_SX}
        >
          {decide.isPending ? "Recording..." : "Record decision"}
        </Button>
        <Button disabled={decide.isPending} onClick={onCancel} sx={TOUCH_TARGET_SX}>
          Cancel
        </Button>
      </Box>
    </Box>
  );
}
