/**
 * Reasoned clash exception form (FR-003). The accommodation reviewer states the
 * reason, the exact offering versions, the accommodation policy version and an
 * expiry. The client only SENDS the request: NestJS decides whether the policy
 * allows exceptions, whether the overlap is real and whether the policy is still
 * current. Nothing here marks an exception as granted.
 */
import { useEffect, useState } from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import {
  buildExceptionPayload,
  formatSchoolTime,
  isValidTimeZone,
  useRecordClashException,
  type ClashExceptionResult,
  type DraftCollisionHint,
  type ExceptionFormValues,
} from "@/hooks/useTimetablePublication";
import { FailureAlert } from "./FailureAlert";

export interface ExceptionFormProps {
  draftId: string;
  timezone: string | null;
  collisions?: readonly DraftCollisionHint[];
}

type Values = Omit<ExceptionFormValues, "draftId" | "timezone">;

const EMPTY: Values = {
  slotNoA: "",
  slotNoB: "",
  cohortId: "",
  reason: "",
  offeringVersionIds: "",
  accommodationVersion: "",
  expiresLocal: "",
};

export function ExceptionForm({ draftId, timezone, collisions = [] }: ExceptionFormProps) {
  const record = useRecordClashException();
  const { reset } = record;
  const [values, setValues] = useState<Values>(EMPTY);
  const [fieldError, setFieldError] = useState<{ field: string; message: string } | null>(null);
  const [recorded, setRecorded] = useState<ClashExceptionResult | null>(null);
  const tzKnown = isValidTimeZone(timezone);

  useEffect(() => {
    // A different draft is a different action: start a new intent.
    reset();
    setValues(EMPTY);
    setRecorded(null);
    setFieldError(null);
  }, [draftId, reset]);

  const frozen = record.frozen !== null;
  const locked = frozen || record.pending;
  const set = (field: keyof Values) => (e: { target: { value: string } }) =>
    setValues((prev) => ({ ...prev, [field]: e.target.value }));
  const errorFor = (field: string) => (fieldError?.field === field ? fieldError.message : undefined);

  const pickCollision = (index: string) => {
    const hit = collisions[Number(index)];
    if (!hit) return;
    const [a, b] = hit.slot_no < hit.other_slot_no
      ? [hit.slot_no, hit.other_slot_no]
      : [hit.other_slot_no, hit.slot_no];
    setValues((prev) => ({ ...prev, slotNoA: String(a), slotNoB: String(b), cohortId: hit.resource_id }));
  };

  const send = async () => {
    setFieldError(null);
    const built = buildExceptionPayload({ ...values, draftId, timezone: timezone ?? "" });
    const payload = built.ok ? built.payload : record.frozen;
    if (!payload) {
      if (!built.ok) setFieldError({ field: built.field, message: built.message });
      return;
    }
    try {
      const result = await record.submit(payload);
      setRecorded(result);
      setValues(EMPTY);
    } catch {
      // Rendered from record.failure.
    }
  };

  return (
    <Stack spacing={2} component="form" aria-label="Record a reasoned clash exception"
      onSubmit={(e) => { e.preventDefault(); void send(); }}>
      <Typography variant="subtitle1">Record a reasoned clash exception</Typography>
      <Typography variant="body2" color="text.secondary">
        The server checks that the school policy allows exceptions, that these slots really
        overlap in the draft, and that the policy has not changed. Editing the calendar never
        creates an exception. Recording one returns the draft to unvalidated.
      </Typography>
      {collisions.length > 0 ? (
        <TextField select label="Start from a listed collision" value="" disabled={locked}
          onChange={(e) => pickCollision(e.target.value)}>
          {collisions.map((c, i) => (
            <MenuItem key={`${c.slot_no}-${c.other_slot_no}-${c.resource_id}`} value={String(i)}>
              Slots {c.slot_no} and {c.other_slot_no}
            </MenuItem>
          ))}
        </TextField>
      ) : null}
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
        <TextField label="First slot number" value={values.slotNoA} onChange={set("slotNoA")}
          disabled={locked} required error={!!errorFor("slotNoA")} helperText={errorFor("slotNoA")}
          slotProps={{ htmlInput: { inputMode: "numeric" } }} />
        <TextField label="Second slot number" value={values.slotNoB} onChange={set("slotNoB")}
          disabled={locked} required error={!!errorFor("slotNoB")} helperText={errorFor("slotNoB")}
          slotProps={{ htmlInput: { inputMode: "numeric" } }} />
      </Stack>
      <TextField label="Cohort the slots overlap on" value={values.cohortId} onChange={set("cohortId")}
        disabled={locked} required error={!!errorFor("cohortId")} helperText={errorFor("cohortId")} />
      <TextField label="Reviewer's reason" value={values.reason} onChange={set("reason")}
        disabled={locked} required multiline minRows={2} error={!!errorFor("reason")}
        helperText={errorFor("reason") ?? "Restricted: visible to reviewers and affected staff only."}
        slotProps={{ htmlInput: { maxLength: 500 } }} />
      <TextField label="Exact offering versions" value={values.offeringVersionIds}
        onChange={set("offeringVersionIds")} disabled={locked} required
        error={!!errorFor("offeringVersionIds")}
        helperText={errorFor("offeringVersionIds") ?? "Comma-separated offering version ids (1 to 10)."} />
      <TextField label="Accommodation policy version" value={values.accommodationVersion}
        onChange={set("accommodationVersion")} disabled={locked} required
        error={!!errorFor("accommodationVersion")} helperText={errorFor("accommodationVersion")}
        slotProps={{ htmlInput: { inputMode: "numeric" } }} />
      <TextField label={`Expires (${tzKnown ? timezone : "school timezone unknown"})`} type="datetime-local"
        value={values.expiresLocal} onChange={set("expiresLocal")} disabled={locked || !tzKnown} required
        error={!!errorFor("expiresLocal")} helperText={errorFor("expiresLocal")}
        slotProps={{ inputLabel: { shrink: true } }} />

      {record.failure ? (
        <FailureAlert failure={record.failure} onRetrySame={frozen ? () => void send() : undefined}
          retryDisabled={record.pending} />
      ) : null}
      {recorded ? (
        <Alert severity="success" role="status">
          The server recorded the exception for slots {recorded.slot_no_a} and {recorded.slot_no_b},
          valid until {formatSchoolTime(recorded.expires_at, timezone)}. Validate the draft again
          before publishing.
        </Alert>
      ) : null}
      <Button type="submit" variant="contained" disabled={record.pending || (!tzKnown && !frozen)}
        sx={{ alignSelf: "flex-start" }}>
        {frozen ? "Retry the same request" : "Submit for server review"}
      </Button>
    </Stack>
  );
}

export default ExceptionForm;
