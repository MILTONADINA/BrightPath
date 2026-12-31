import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { listed, type FeeList } from './use-fee-choices';

const setup = {
  School: 'No schools available. Ask an administrator to assign your school in Access settings.',
  'Academic year': 'No academic years. Add a year in Academic calendar first.',
  'Grade level': 'No grade levels. Set up grade levels in School setup first.',
  Term: 'No terms. Add terms in Academic calendar or use the whole year.',
  'Fee structures': 'No matching fees. Set up active fees for this year in Fee structures first.',
  'Fee items': 'No matching fee items.',
};
type Label = keyof typeof setup;

export function FeeListNotice({ list, label }: { list: FeeList; label: Label }) {
  if (list.status === 'failed') return (
    <Typography role="alert" color="error">
      Could not load {label.toLowerCase()}. Check your access or connection.
      <Button onClick={list.retry} type="button">Retry</Button>
    </Typography>
  );
  if (list.status === 'ready' && list.rows.length) return null;
  return (
    <Typography role="status" variant="body2">
      {list.status === 'waiting' ? 'Choose an academic year first.'
        : list.status === 'loading' ? `Loading ${label.toLowerCase()}…` : setup[label]}
    </Typography>
  );
}

export function FeeChoice({ id, label, list, value, onChange, fixed, error }: {
  id: string;
  label: Exclude<Label, 'Fee structures' | 'Fee items'>;
  list: FeeList;
  value: string;
  onChange: (value: string) => void;
  fixed?: boolean;
  error?: string;
}) {
  const optional = label === 'Term';
  const missing = value !== '' && !listed(list, value);
  return (
    <Stack spacing={1}>
      <TextField
        select
        id={id}
        label={label}
        slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
        disabled={fixed || list.status !== 'ready' || (!optional && !list.rows.length)}
        required={!fixed && !optional}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        error={Boolean(error) || (missing && list.status === 'ready')}
        helperText={error || (fixed ? 'Fixed for this record.' : undefined)}
      >
        <option value="" disabled={!optional}>{optional ? 'Whole year' : `Choose ${label.toLowerCase()}`}</option>
        {missing && <option value={value} disabled>
          {list.status === 'loading' ? 'Loading…' : 'No longer available'}
        </option>}
        {list.rows.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
      </TextField>
      <FeeListNotice label={label} list={list} />
    </Stack>
  );
}
