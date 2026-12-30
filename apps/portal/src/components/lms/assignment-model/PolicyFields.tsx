/**
 * Feature 65 / US-65.2: the assessment-policy section. The maximum score is a decimal
 * string with a unit and a precision; the due time is a school-local wall-clock value
 * (keyboard-operable native date/time input); every required rule is listed. There is no
 * late-penalty or percentage field: a penalty exists only as a separate consequence.
 */
import Box from "@mui/material/Box";
import FormLabel from "@mui/material/FormLabel";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { LMS_ENABLED_FORMATS, LMS_POLICY_RULE_FIELDS, type LmsPolicyDraft } from "./policy-inputs";
import { TOUCH_TARGET_SX } from "./LmsModelStates.helpers";

interface Props {
  value: LmsPolicyDraft;
  onChange: (next: LmsPolicyDraft) => void;
  disabled?: boolean;
  /** When true the submission format is fixed (an extension cannot change it). */
  formatLocked?: boolean;
}

const intOrUndefined = (raw: string): number | undefined => {
  if (raw.trim() === "") return undefined;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) ? n : undefined;
};

export function PolicyFields({ value, onChange, disabled, formatLocked }: Props) {
  const set = <K extends keyof LmsPolicyDraft>(key: K, v: LmsPolicyDraft[K]) => onChange({ ...value, [key]: v });

  return (
    <Box component="fieldset" disabled={disabled} sx={{ border: 0, p: 0, m: 0, display: "flex", flexDirection: "column", gap: 2 }}>
      <FormLabel component="legend">Assessment policy</FormLabel>
      <Typography variant="body2" color="text.secondary">
        Publication binds these terms as an immutable policy version. After publication they change only through a
        reasoned extension or correction.
      </Typography>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
        <TextField
          label="Maximum score"
          required
          value={value.max_score ?? ""}
          onChange={(e) => set("max_score", e.target.value.trim())}
          inputProps={{ inputMode: "decimal", pattern: "\\d{1,6}(\\.\\d{1,6})?" }}
          helperText="A number greater than zero, for example 20 or 12.5"
        />
        <TextField
          label="Score unit"
          required
          value={value.score_unit ?? ""}
          onChange={(e) => set("score_unit", e.target.value)}
          inputProps={{ maxLength: 50 }}
          helperText="For example points or marks"
        />
        <TextField
          label="Score precision"
          required
          type="number"
          value={value.score_precision ?? ""}
          onChange={(e) => set("score_precision", intOrUndefined(e.target.value))}
          inputProps={{ min: 0, max: 3, step: 1 }}
          helperText="Decimal places, 0 to 3"
        />
      </Stack>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
        <TextField
          label="Due (school local time)"
          required
          type="datetime-local"
          value={value.due_local ?? ""}
          onChange={(e) => set("due_local", e.target.value.slice(0, 16))}
          InputLabelProps={{ shrink: true }}
          helperText="The school's time zone resolves the exact instant"
        />
        <TextField
          select
          label="Submission format"
          required
          disabled={disabled || formatLocked}
          value={value.submission_format ?? ""}
          onChange={(e) => set("submission_format", e.target.value as LmsPolicyDraft["submission_format"])}
          sx={{ minWidth: 200 }}
        >
          {LMS_ENABLED_FORMATS.map((f) => (
            <MenuItem key={f.value} value={f.value} sx={TOUCH_TARGET_SX}>
              {f.label}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          label="Attempts allowed"
          required
          type="number"
          value={value.attempts_allowed ?? ""}
          onChange={(e) => set("attempts_allowed", intOrUndefined(e.target.value))}
          inputProps={{ min: 1, max: 20, step: 1 }}
        />
      </Stack>
      <Typography component="h4" variant="subtitle2">
        Required rules
      </Typography>
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, gap: 2 }}>
        {LMS_POLICY_RULE_FIELDS.map((rule) => (
          <TextField
            key={rule.key}
            label={rule.label}
            required
            value={value[rule.key] ?? ""}
            onChange={(e) => set(rule.key, e.target.value)}
            inputProps={{ maxLength: 200 }}
          />
        ))}
      </Box>
    </Box>
  );
}
