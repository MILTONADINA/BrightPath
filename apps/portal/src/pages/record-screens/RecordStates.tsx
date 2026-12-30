/**
 * Error states and the fixed-list picker shared by the record screens. A refusal shows the server's own typed message.
 */
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { academicFailure } from '@/lib/api/academic-versions';
import { AcademicFailureNotice } from '@/pages/academic/versions/AcademicVersionStates';
import type { Choice } from './recordApi';

export function Failure({ error }: { error: unknown }) {
  return <AcademicFailureNotice failure={academicFailure(error)} />;
}

export function ChoiceField({
  label,
  value,
  onChange,
  choices,
  optional = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  choices: readonly Choice[];
  optional?: boolean;
}) {
  return (
    <TextField
      select
      fullWidth
      label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      helperText={choices.length === 0 ? 'Nothing to choose from yet.' : undefined}
    >
      {optional && <MenuItem value="">None</MenuItem>}
      {choices.map((choice) => (
        <MenuItem key={choice.value} value={choice.value}>
          {choice.label}
        </MenuItem>
      ))}
    </TextField>
  );
}
