/** Feature 93 FR-017: one policy draft. Every identifier is chosen, never typed. */
import { useRef, useState, type FormEvent } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { newIntentId } from "@/lib/domain-persistence/intent-id";
import { ALWAYS_KEPT, type DraftBody, type SchoolOption } from "./subscriptionPoliciesApi";

const HOURS = [
  ["grace_period_hours", "Grace period (hours)"],
  ["notice_hours", "Notice (hours)"],
  ["appeal_window_hours", "Appeal window (hours)"],
] as const;

const EMPTY = {
  school: "",
  grace_period_hours: "",
  notice_hours: "",
  appeal_window_hours: "",
  skew: "",
  outage: "",
  effective: "",
  reason: "",
};

interface Props {
  schools: SchoolOption[];
  busy: boolean;
  onSave: (body: DraftBody) => Promise<unknown>;
}

export function DraftForm({ schools, busy, onSave }: Props) {
  const [values, setValues] = useState(EMPTY);
  const [immediate, setImmediate] = useState(false);
  // One intent per saved draft, so a retry can never draft twice.
  const intent = useRef(newIntentId());
  const field = (name: keyof typeof EMPTY) => ({
    value: values[name],
    onChange: (event: { target: { value: string } }) =>
      setValues((current) => ({ ...current, [name]: event.target.value })),
  });

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const hours: Partial<Record<(typeof HOURS)[number][0], number>> = {};
    for (const [name] of HOURS) if (values[name] !== "") hours[name] = Number(values[name]);
    try {
      await onSave({
        intent_id: intent.current,
        ...(values.school ? { tenant_id: values.school } : {}),
        ...hours,
        skew_tolerance_seconds: Number(values.skew),
        ...(values.outage ? { outage_rule: values.outage } : {}),
        allows_immediate_cancel: immediate,
        minimum_rights: [], // Additions to the always-kept set are not offered yet.
        effective_at: new Date(values.effective).toISOString(),
        reason: values.reason.trim(),
      });
    } catch {
      return; // The page shows the refusal; the values and the intent stay.
    }
    intent.current = newIntentId();
    setValues(EMPTY);
    setImmediate(false);
  };

  return (
    <Box component="form" aria-label="Draft a policy" onSubmit={(e) => void submit(e)}
      sx={{ display: "flex", flexDirection: "column", gap: 2, maxWidth: 640 }}>
      <Typography variant="h5" component="h2">Draft a policy</Typography>
      <TextField select label="School" {...field("school")}
        slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}>
        <MenuItem value="">Platform default</MenuItem>
        {schools.map((school) => (
          <MenuItem key={school.id} value={school.id}>{school.name}</MenuItem>
        ))}
      </TextField>
      {HOURS.map(([name, label]) => (
        <TextField key={name} type="number" label={label} {...field(name)}
          slotProps={{ htmlInput: { min: 0, max: 8760, step: 1 } }} />
      ))}
      <TextField type="number" required label="Clock tolerance (seconds)" {...field("skew")}
        slotProps={{ htmlInput: { min: 0, max: 3600, step: 1 } }} />
      <TextField select label="During a provider outage" {...field("outage")}>
        <MenuItem value="">Not set</MenuItem>
        <MenuItem value="extend_grace">Extend the grace period</MenuItem>
        <MenuItem value="retain_access">Keep access</MenuItem>
      </TextField>
      <FormControlLabel label="Allows immediate cancellation"
        control={<Checkbox checked={immediate} onChange={(_, checked) => setImmediate(checked)} />} />
      <Typography color="text.secondary">
        Always kept while past due: {ALWAYS_KEPT.join(", ")}.
      </Typography>
      <TextField type="datetime-local" required label="Effective from" {...field("effective")}
        slotProps={{ inputLabel: { shrink: true } }} />
      <TextField required multiline label="Reason" {...field("reason")}
        slotProps={{ htmlInput: { maxLength: 500 } }} />
      <Box>
        <Button type="submit" variant="contained" disabled={busy} sx={{ minHeight: 48 }}>Save draft</Button>
      </Box>
    </Box>
  );
}
