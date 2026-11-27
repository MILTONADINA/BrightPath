/**
 * Feature 91 (FR-014, US-91.2): per-component required evidence and OPTIONAL
 * duration requirements. A duration is only sent when the editor declares it;
 * its amount starts empty and its unit has no preselected value.
 */

import Box from "@mui/material/Box";
import Checkbox from "@mui/material/Checkbox";
import FormControl from "@mui/material/FormControl";
import FormControlLabel from "@mui/material/FormControlLabel";
import InputLabel from "@mui/material/InputLabel";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import {
  TVET_UNIT_DURATION_UNITS,
  type TvetUnitDurationUnit,
} from "@/hooks/useTvet/competencyUnitVersions";
import type { TvetDurationDraft } from "./unitVersionForm";

interface UnitComponentFieldsProps {
  components: string[];
  evidenceText: Record<string, string>;
  durations: Record<string, TvetDurationDraft>;
  knownEvidenceForms: Record<string, string[]>;
  disabled: boolean;
  onEvidenceChange: (componentKey: string, text: string) => void;
  onDurationChange: (componentKey: string, draft: TvetDurationDraft) => void;
}

const EMPTY_DURATION: TvetDurationDraft = { declared: false, amount: "", unit: "" };

export function UnitComponentFields({
  components,
  evidenceText,
  durations,
  knownEvidenceForms,
  disabled,
  onEvidenceChange,
  onDurationChange,
}: UnitComponentFieldsProps) {
  if (components.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        Components appear here once the rule&apos;s components are known.
      </Typography>
    );
  }
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      {components.map((key) => {
        const duration = durations[key] ?? EMPTY_DURATION;
        const known = knownEvidenceForms[key] ?? [];
        const evidenceId = `unit-evidence-${key}`;
        return (
          <Box
            key={key}
            component="fieldset"
            sx={{ border: 1, borderColor: "divider", borderRadius: 1, px: 2, py: 1.5, m: 0 }}
          >
            <Typography component="legend" variant="subtitle2" sx={{ px: 0.5 }}>
              Component: {key}
            </Typography>
            <TextField
              id={evidenceId}
              label="Required evidence forms (comma-separated)"
              value={evidenceText[key] ?? ""}
              onChange={(e) => onEvidenceChange(key, e.target.value)}
              helperText={
                known.length > 0
                  ? `Already accepted under this rule: ${known.join(", ")}`
                  : "Use the evidence forms the selected rule permits."
              }
              disabled={disabled}
              fullWidth
              size="small"
              margin="dense"
            />
            <FormControlLabel
              control={
                <Checkbox
                  checked={duration.declared}
                  disabled={disabled}
                  onChange={(e) =>
                    onDurationChange(key, e.target.checked
                      ? { ...duration, declared: true }
                      : { ...EMPTY_DURATION })
                  }
                />
              }
              label="The rule declares a duration for this component"
            />
            {duration.declared && (
              <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap" }}>
                <TextField
                  label={`Required duration for ${key}`}
                  type="number"
                  value={duration.amount}
                  onChange={(e) => onDurationChange(key, { ...duration, amount: e.target.value })}
                  disabled={disabled}
                  size="small"
                  slotProps={{ htmlInput: { min: 0, step: "any", inputMode: "decimal" } }}
                  sx={{ flex: "1 1 10rem" }}
                />
                <FormControl size="small" sx={{ flex: "1 1 10rem" }} disabled={disabled}>
                  <InputLabel id={`unit-duration-unit-${key}`}>Duration unit for {key}</InputLabel>
                  <Select
                    labelId={`unit-duration-unit-${key}`}
                    label={`Duration unit for ${key}`}
                    value={duration.unit}
                    onChange={(e) =>
                      onDurationChange(key, {
                        ...duration,
                        unit: e.target.value as TvetUnitDurationUnit | "",
                      })
                    }
                  >
                    {TVET_UNIT_DURATION_UNITS.map((u) => (
                      <MenuItem key={u} value={u}>
                        {u}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Box>
            )}
          </Box>
        );
      })}
    </Box>
  );
}
