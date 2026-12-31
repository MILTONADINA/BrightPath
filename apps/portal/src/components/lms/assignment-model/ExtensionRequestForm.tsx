/**
 * Feature 65 / US-65.2: "Request extension/correction". It never edits the original
 * policy: it records a reasoned superseding version bound to the current assignment
 * version (compare-and-set). The reason is 1..500 characters. An extension may only move
 * the due time later; any other change is a correction.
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
import Typography from "@mui/material/Typography";
import type { LmsModelAssignment, LmsPolicyVersion } from "@/lib/api/lmsAssignmentModel";
import { useLmsIntent, useRequestLmsExtension } from "@/hooks/useLmsAssignmentModel";
import { LmsErrorSummary } from "./LmsModelStates";
import { TOUCH_TARGET_SX } from "./LmsModelStates.helpers";

export const LMS_REASON_MAX = 500;

interface Props {
  assignment: LmsModelAssignment;
  current: LmsPolicyVersion | null;
  onRecorded: (assignment: LmsModelAssignment, policy: LmsPolicyVersion) => void;
}

function extensionFormProblems(reason: string, dueLocal: string): string[] {
  const problems: string[] = [];
  const trimmed = reason.trim();
  if (trimmed.length < 1) problems.push("Reason is required");
  if (reason.length > LMS_REASON_MAX) problems.push(`Reason must be at most ${LMS_REASON_MAX} characters`);
  if (!dueLocal) problems.push("New due date and time is required");
  return problems;
}

export function ExtensionRequestForm({ assignment, current, onRecorded }: Props) {
  const extend = useRequestLmsExtension();
  const send = useSingleFlightMutation(extend.mutate);
  const [intentId, renewIntent] = useLmsIntent();
  const [kind, setKind] = useState<"extension" | "correction">("extension");
  const [reason, setReason] = useState("");
  const [dueLocal, setDueLocal] = useState(current?.due_local ?? "");
  const problems = extensionFormProblems(reason, dueLocal);

  const requestKey = JSON.stringify({ kind, reason, dueLocal, v: assignment.assignment_version });
  useEffect(() => {
    renewIntent();
  }, [requestKey, renewIntent]);

  const submit = () => {
    if (problems.length > 0) return;
    send(
      {
        id: assignment.id,
        input: {
          intent_id: intentId,
          base_version: assignment.assignment_version,
          kind,
          reason: reason.trim(),
          due_local: dueLocal,
        },
      },
      {
        onSuccess: (result) => {
          setReason("");
          renewIntent();
          onRecorded(result.assignment, result.policy);
        },
      },
    );
  };

  return (
    <Box component="section" aria-labelledby="lms-extension-title" sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <Typography id="lms-extension-title" component="h3" variant="subtitle1">
        Request extension/correction
      </Typography>
      <LmsErrorSummary error={extend.error ?? null} title="The extension or correction was refused" />
      <Box component="fieldset" disabled={extend.isPending} sx={{ border: 0, p: 0, m: 0 }}>
        <FormLabel component="legend">Kind</FormLabel>
        <RadioGroup row value={kind} onChange={(e) => setKind(e.target.value as "extension" | "correction")} name="lms-extension-kind">
          <FormControlLabel value="extension" control={<Radio sx={TOUCH_TARGET_SX} />} label="Extension (later due time)" />
          <FormControlLabel value="correction" control={<Radio sx={TOUCH_TARGET_SX} />} label="Correction" />
        </RadioGroup>
      </Box>
      <TextField disabled={extend.isPending}
        label="New due (school local time)"
        required
        type="datetime-local"
        value={dueLocal}
        onChange={(e) => setDueLocal(e.target.value.slice(0, 16))}
        InputLabelProps={{ shrink: true }}
        sx={{ maxWidth: 320 }}
      />
      <TextField disabled={extend.isPending}
        label="Reason"
        required
        multiline
        minRows={3}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        inputProps={{ maxLength: LMS_REASON_MAX }}
        helperText={`${reason.length}/${LMS_REASON_MAX}. Recorded with your name, authority, base version and time.`}
      />
      {problems.length > 0 && (
        <Box id="lms-extension-missing" role="status" component="ul" sx={{ m: 0, pl: 3 }}>
          {problems.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </Box>
      )}
      <Box>
        <Button
          variant="outlined"
          onClick={submit}
          disabled={problems.length > 0 || extend.isPending}
          aria-describedby={problems.length > 0 ? "lms-extension-missing" : undefined}
          sx={TOUCH_TARGET_SX}
        >
          {extend.isPending ? "Recording..." : "Record extension/correction"}
        </Button>
      </Box>
    </Box>
  );
}
