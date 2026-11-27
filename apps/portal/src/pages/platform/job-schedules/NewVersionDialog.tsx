import { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import FormControlLabel from "@mui/material/FormControlLabel";
import MenuItem from "@mui/material/MenuItem";
import Switch from "@mui/material/Switch";
import TextField from "@mui/material/TextField";
import type { SchedulePolicyFields } from "./jobSchedulesApi";
import type { JobScheduleStringKey, ScheduleText } from "./jobSchedules.strings";

export interface NewVersionSubmit {
  fields: SchedulePolicyFields;
  reason: string;
}

export interface NewVersionDialogProps {
  open: boolean;
  title: string;
  /** Prefill: the current version (New version) or version N (Roll back). */
  initial: SchedulePolicyFields | null;
  busy: boolean;
  text: ScheduleText;
  onCancel: () => void;
  onSubmit: (value: NewVersionSubmit) => void;
}

interface FormState {
  timezone: string;
  calendar_ref: string;
  local_times: string;
  weekdays: string;
  gap_rule: SchedulePolicyFields["gap_rule"];
  repeated_hour_rule: SchedulePolicyFields["repeated_hour_rule"];
  misfire_rule: SchedulePolicyFields["misfire_rule"];
  misfire_grace_seconds: string;
  overlap_rule: SchedulePolicyFields["overlap_rule"];
  max_work: string;
  fairness_rule: SchedulePolicyFields["fairness_rule"];
  tenant_share_percent: string;
  starvation_bound_seconds: string;
  target_queue: string;
  target_job_name: string;
  enabled: boolean;
  effective_at: string;
  reason: string;
}

function toForm(f: SchedulePolicyFields | null): FormState {
  return {
    timezone: f?.timezone ?? "",
    calendar_ref: f?.calendar_ref ?? "",
    local_times: (f?.local_times ?? []).join(", "),
    weekdays: (f?.weekdays ?? []).join(", "),
    gap_rule: f?.gap_rule ?? "shift_forward",
    repeated_hour_rule: f?.repeated_hour_rule ?? "first",
    misfire_rule: f?.misfire_rule ?? "skip_and_record",
    misfire_grace_seconds: String(f?.misfire_grace_seconds ?? 0),
    overlap_rule: f?.overlap_rule ?? "forbid",
    max_work: String(f?.max_work ?? 1),
    fairness_rule: f?.fairness_rule ?? "none",
    tenant_share_percent: f?.tenant_share_percent?.toString() ?? "",
    starvation_bound_seconds: f?.starvation_bound_seconds?.toString() ?? "",
    target_queue: f?.target_queue ?? "",
    target_job_name: f?.target_job_name ?? "",
    enabled: f?.enabled ?? true,
    effective_at: "",
    reason: "",
  };
}

const splitList = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);

function toFields(s: FormState): SchedulePolicyFields {
  const fields: SchedulePolicyFields = {
    timezone: s.timezone.trim(),
    local_times: splitList(s.local_times),
    weekdays: splitList(s.weekdays).map(Number),
    gap_rule: s.gap_rule,
    repeated_hour_rule: s.repeated_hour_rule,
    misfire_rule: s.misfire_rule,
    misfire_grace_seconds: Number(s.misfire_grace_seconds),
    overlap_rule: s.overlap_rule,
    max_work: Number(s.max_work),
    fairness_rule: s.fairness_rule,
    enabled: s.enabled,
  };
  if (s.calendar_ref.trim()) fields.calendar_ref = s.calendar_ref.trim();
  if (s.fairness_rule === "tenant_share" && s.tenant_share_percent) {
    fields.tenant_share_percent = Number(s.tenant_share_percent);
  }
  if (s.starvation_bound_seconds) fields.starvation_bound_seconds = Number(s.starvation_bound_seconds);
  if (s.target_queue.trim()) fields.target_queue = s.target_queue.trim();
  if (s.target_job_name.trim()) fields.target_job_name = s.target_job_name.trim();
  if (s.effective_at.trim()) fields.effective_at = s.effective_at.trim();
  return fields;
}

type TextKey = Exclude<keyof FormState, "enabled" | "gap_rule" | "repeated_hour_rule" | "misfire_rule" | "overlap_rule" | "fairness_rule">;

const TEXT_FIELDS: { key: TextKey; label: JobScheduleStringKey; numeric?: boolean }[] = [
  { key: "timezone", label: "fieldTimezone" },
  { key: "calendar_ref", label: "fieldCalendarRef" },
  { key: "local_times", label: "fieldLocalTimes" },
  { key: "weekdays", label: "fieldWeekdays" },
  { key: "misfire_grace_seconds", label: "fieldMisfireGrace", numeric: true },
  { key: "max_work", label: "fieldMaxWork", numeric: true },
  { key: "tenant_share_percent", label: "fieldTenantShare", numeric: true },
  { key: "starvation_bound_seconds", label: "fieldStarvation", numeric: true },
  { key: "target_queue", label: "fieldTargetQueue" },
  { key: "target_job_name", label: "fieldTargetJob" },
  { key: "effective_at", label: "fieldEffectiveAt" },
];

type SelectKey = "gap_rule" | "repeated_hour_rule" | "misfire_rule" | "overlap_rule" | "fairness_rule";

const SELECT_FIELDS: { key: SelectKey; label: JobScheduleStringKey; options: string[] }[] = [
  { key: "gap_rule", label: "fieldGapRule", options: ["shift_forward", "skip"] },
  { key: "repeated_hour_rule", label: "fieldRepeatedHour", options: ["first", "second"] },
  { key: "misfire_rule", label: "fieldMisfire", options: ["skip_and_record", "catch_up_one"] },
  { key: "overlap_rule", label: "fieldOverlap", options: ["forbid", "allow"] },
  { key: "fairness_rule", label: "fieldFairness", options: ["none", "tenant_share"] },
];

export function NewVersionDialog({ open, title, initial, busy, text, onCancel, onSubmit }: NewVersionDialogProps) {
  const [form, setForm] = useState<FormState>(() => toForm(initial));

  useEffect(() => {
    if (open) setForm(toForm(initial));
  }, [open, initial]);

  const reasonValid = form.reason.trim().length >= 1 && form.reason.length <= 500;
  const canSubmit = reasonValid && form.timezone.trim().length > 0 && splitList(form.local_times).length > 0 && !busy;
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((s) => ({ ...s, [key]: value }));

  return (
    <Dialog open={open} onClose={busy ? undefined : onCancel} fullWidth maxWidth="sm" aria-labelledby="job-schedule-version-title">
      <DialogTitle id="job-schedule-version-title">{title}</DialogTitle>
      <DialogContent>
        <Box sx={{ display: "grid", gap: 2, paddingBlockStart: 1, gridTemplateColumns: { sm: "1fr 1fr" } }}>
          {TEXT_FIELDS.map((f) => (
            <TextField
              key={f.key}
              size="small"
              label={text(f.label)}
              value={form[f.key]}
              type={f.numeric ? "number" : "text"}
              helperText={f.key === "target_queue" ? text("targetHint") : undefined}
              disabled={f.key === "tenant_share_percent" && form.fairness_rule !== "tenant_share"}
              onChange={(e) => set(f.key, e.target.value)}
            />
          ))}
          {SELECT_FIELDS.map((f) => (
            <TextField
              key={f.key}
              select
              size="small"
              label={text(f.label)}
              value={form[f.key]}
              onChange={(e) => set(f.key, e.target.value as FormState[typeof f.key])}
            >
              {f.options.map((o) => (
                <MenuItem key={o} value={o}>
                  {o}
                </MenuItem>
              ))}
            </TextField>
          ))}
          <FormControlLabel
            control={<Switch checked={form.enabled} onChange={(e) => set("enabled", e.target.checked)} />}
            label={text("fieldEnabled")}
          />
        </Box>
        <TextField
          sx={{ marginBlockStart: 2 }}
          fullWidth
          required
          multiline
          minRows={2}
          label={text("fieldReason")}
          helperText={text("reasonHint")}
          value={form.reason}
          error={form.reason.length > 500}
          inputProps={{ maxLength: 500 }}
          onChange={(e) => set("reason", e.target.value)}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel} disabled={busy}>
          {text("cancel")}
        </Button>
        <Button
          variant="contained"
          disabled={!canSubmit}
          onClick={() => onSubmit({ fields: toFields(form), reason: form.reason.trim() })}
        >
          {text("save")}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
