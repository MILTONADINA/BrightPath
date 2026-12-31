/** One or many choices from a server list, with its loading, empty and failed states. */
import { Autocomplete, Button, TextField } from '@mui/material';
import type { StaffChoice } from '@/lib/api/tertiary-staff-choices';
import type { StaffChoices } from './useStaffChoices';

interface Base {
  id: string;
  label: string;
  choices: StaffChoices;
  /** Said when the list is empty: what has to happen first. */
  empty: string;
  helperText?: string;
  error?: boolean;
}
interface One extends Base {
  value: string;
  onChange: (choice: StaffChoice | null) => void;
}
interface Many extends Base {
  value: string[];
  onChange: (ids: string[]) => void;
}

function useParts({ id, label, choices, empty, helperText, error }: Base) {
  const failed = choices.state === 'failed';
  const none = choices.state === 'ready' && choices.items.length === 0;
  return {
    loading: choices.state === 'loading',
    disabled: failed || none,
    field: {
      id,
      label,
      error: error || failed,
      helperText: failed ? 'Could not load the choices.' : none ? empty : helperText,
    },
    retry: failed ? (
      <Button size="small" onClick={choices.retry} aria-label={`Retry ${label}`}>Retry</Button>
    ) : null,
  };
}

export function ChoicePicker(props: One) {
  const { field, retry, ...state } = useParts(props);
  const { choices, value, onChange } = props;
  return (
    <div style={{ width: '100%' }}>
      <Autocomplete
        {...state}
        id={props.id}
        options={choices.items}
        value={choices.items.find((c) => c.id === value) ?? null}
        getOptionLabel={(c) => c.label}
        isOptionEqualToValue={(a, b) => a.id === b.id}
        getOptionKey={(c) => c.id}
        onChange={(_, choice) => onChange(choice)}
        renderInput={(params) => <TextField {...params} {...field} size="small" fullWidth />}
      />
      {retry}
    </div>
  );
}

export function ChoicesPicker(props: Many) {
  const { field, retry, ...state } = useParts(props);
  const { choices, value, onChange } = props;
  return (
    <div style={{ width: '100%' }}>
      <Autocomplete
        {...state}
        multiple
        disableCloseOnSelect
        id={props.id}
        options={choices.items}
        value={choices.items.filter((c) => value.includes(c.id))}
        getOptionLabel={(c) => c.label}
        isOptionEqualToValue={(a, b) => a.id === b.id}
        getOptionKey={(c) => c.id}
        onChange={(_, picked) => onChange(picked.map((c) => c.id))}
        renderInput={(params) => <TextField {...params} {...field} size="small" fullWidth />}
      />
      {retry}
    </div>
  );
}
