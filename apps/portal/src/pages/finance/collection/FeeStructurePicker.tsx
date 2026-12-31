import Autocomplete from '@mui/material/Autocomplete';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { FeeListNotice } from './FeeChoice';
import { listed, type FeeList } from './use-fee-choices';

export function FeeStructurePicker({ list, value, onChange, error, label = 'Fee structures' }: {
  label?: 'Fee structures' | 'Fee items';
  list: FeeList;
  value: string[];
  onChange: (ids: string[]) => void;
  error?: string;
}) {
  const missing = list.status === 'ready' && value.some((id) => !listed(list, id));
  const names = new Map(list.rows.map((row) => [row.id, row.name]));
  return (
    <Stack spacing={1}>
      <Autocomplete
        multiple
        filterSelectedOptions
        id={`fee-draft-${label.toLowerCase().replace(' ', '-')}`}
        options={list.rows.map((row) => row.id)}
        getOptionKey={(id) => id}
        getOptionLabel={(id) => names.get(id) ?? (list.status === 'loading' ? 'Loading…' : 'No longer available')}
        disabled={list.status !== 'ready' || (!value.length && !list.rows.length)}
        value={value}
        onChange={(_, ids) => onChange(ids)}
        renderInput={(params) => (
          <TextField
            {...params}
            label={label}
            error={Boolean(error) || missing}
            helperText={error ?? (missing ? 'Remove unavailable fees before saving.' : 'Choose one or more fees.')}
          />
        )}
      />
      <FeeListNotice list={list} label={label} />
    </Stack>
  );
}
