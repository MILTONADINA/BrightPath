/**
 * Loading, empty, error and refused states plus the server-list picker shared by
 * the record screens. A refusal shows the server's own typed message.
 */
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { useQuery } from '@tanstack/react-query';
import { academicFailure } from '@/lib/api/academic-versions';
import { AcademicFailureNotice } from '@/pages/academic/versions/AcademicVersionStates';
import type { Choice } from './recordApi';

export function Failure({ error }: { error: unknown }) {
  return <AcademicFailureNotice failure={academicFailure(error)} />;
}

export function useChoices(key: string, load: () => Promise<Choice[]>, enabled = true) {
  return useQuery({ queryKey: ['record-choices', key], queryFn: load, enabled, retry: false });
}

export function ChoiceField({
  label,
  value,
  onChange,
  query,
  optional = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  query: ReturnType<typeof useChoices>;
  optional?: boolean;
}) {
  const choices = query.data ?? [];
  // A value taken from a record row stays selectable when the list does not hold it.
  const shown = value && !choices.some((c) => c.value === value) ? [{ value, label: 'Current selection' }, ...choices] : choices;
  const help = query.isError
    ? academicFailure(query.error).message
    : query.isLoading
      ? 'Loading choices…'
      : query.isSuccess && choices.length === 0
        ? 'Nothing to choose from yet.'
        : undefined;
  return (
    <TextField
      select
      fullWidth
      label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      error={query.isError}
      helperText={help}
    >
      {optional && <MenuItem value="">None</MenuItem>}
      {shown.map((choice) => (
        <MenuItem key={choice.value} value={choice.value}>
          {choice.label}
        </MenuItem>
      ))}
    </TextField>
  );
}
