/**
 * One assessment component input, driven by the approved schema component.
 * No default value is ever pre-filled (no 0-100 default, no midpoint) and no
 * client-side averaging or weighting is computed: the server applies the
 * approved rule.
 */
import FormControl from '@mui/material/FormControl';
import FormHelperText from '@mui/material/FormHelperText';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import TextField from '@mui/material/TextField';
import type { AssessmentRequirementComponent } from '@/lib/api/tvet/placement-detail';
import { componentValueProblem } from './AssessmentComponentField.helpers';

export interface AssessmentComponentFieldProps {
  component: AssessmentRequirementComponent;
  value: string;
  onChange: (value: string) => void;
  showProblem: boolean;
}

export function AssessmentComponentField({ component, value, onChange, showProblem }: AssessmentComponentFieldProps) {
  const id = `assessment-${component.component_key}`;
  const problem = showProblem ? componentValueProblem(component, value) : null;
  const scaleHint =
    component.scale_kind === 'numeric'
      ? `Scale ${component.scale_min ?? '?'} to ${component.scale_max ?? '?'}`
      : `Scale: ${(component.scale_values ?? []).join(', ')}`;
  const weightHint = component.weight_percent ? ` · weight ${component.weight_percent}% (applied by the approved rule)` : '';

  if (component.scale_kind === 'categorical') {
    return (
      <FormControl fullWidth required error={!!problem} sx={{ mb: 2 }}>
        <InputLabel id={`${id}-label`}>{component.label}</InputLabel>
        <Select
          labelId={`${id}-label`}
          id={id}
          label={component.label}
          value={value}
          onChange={(e) => onChange(String(e.target.value))}
          displayEmpty={false}
        >
          {(component.scale_values ?? []).map((v) => (
            <MenuItem key={v} value={v} sx={{ minHeight: 48 }}>{v}</MenuItem>
          ))}
        </Select>
        <FormHelperText>{problem ?? `${scaleHint}${weightHint}`}</FormHelperText>
      </FormControl>
    );
  }
  return (
    <TextField
      id={id}
      label={component.label}
      value={value}
      onChange={(e) => onChange(e.target.value.trim())}
      required
      fullWidth
      error={!!problem}
      helperText={problem ?? `${scaleHint}${weightHint}`}
      inputProps={{ inputMode: 'decimal', maxLength: 11 }}
      sx={{ mb: 2 }}
    />
  );
}
