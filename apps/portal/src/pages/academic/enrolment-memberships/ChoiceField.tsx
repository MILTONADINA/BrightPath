/**
 * A native select over one published list, with its loading, empty and error
 * states. When the list cannot be read (it needs another capability), the record
 * id is typed by hand instead.
 */
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import LinearProgress from '@mui/material/LinearProgress';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import type { UseQueryResult } from '@tanstack/react-query';
import { enrolmentFailure } from '@/lib/api/enrolment-memberships/failure';
import type { Choice, Choices } from '@/lib/api/enrolment-memberships/reads';

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface Props {
  label: string;
  typedLabel: string;
  plural: string;
  emptyText: string;
  chooseError: string;
  /** False when the list's own operation is not admitted: it is never read. */
  available: boolean;
  query: UseQueryResult<Choices>;
  value: Choice | null;
  onChange: (value: Choice | null) => void;
  showError: boolean;
  disabled: boolean;
}

export function ChoiceField(props: Props) {
  const { label, typedLabel, plural, query, value, onChange, showError, disabled } = props;
  const invalid = showError && !UUID.test(value?.id ?? '');

  const typed = (
    <TextField
      label={typedLabel}
      value={value?.id ?? ''}
      onChange={(event) => {
        const id = event.target.value.trim();
        onChange(id ? { id, label: id } : null);
      }}
      error={invalid}
      helperText={invalid ? `Enter the ${typedLabel.toLowerCase()} (a UUID).` : undefined}
      disabled={disabled}
    />
  );

  if (!props.available) {
    return (
      <Stack spacing={1}>
        <Alert severity="info">{`The list of ${plural} is not available to you. Enter the id.`}</Alert>
        {typed}
      </Stack>
    );
  }
  if (query.isPending) return <LinearProgress aria-label={`Loading ${plural}`} />;
  if (query.isError) {
    const failure = enrolmentFailure(query.error);
    return (
      <Stack spacing={1}>
        <Alert severity="warning" action={<Button onClick={() => void query.refetch()}>{`Retry ${plural}`}</Button>}>
          {`The list of ${plural} could not be read${failure.code ? ` (code: ${failure.code})` : ''}.`}
        </Alert>
        {typed}
      </Stack>
    );
  }

  const { items, more } = query.data;
  // A choice handed over or made under an earlier search stays listed.
  const options = value && !items.some((item) => item.id === value.id) ? [value, ...items] : items;
  return (
    <Stack spacing={1}>
      {items.length === 0 ? <Alert severity="info">{props.emptyText}</Alert> : null}
      <TextField
        select
        label={label}
        value={value?.id ?? ''}
        onChange={(event) => onChange(options.find((item) => item.id === event.target.value) ?? null)}
        error={invalid}
        helperText={
          invalid ? props.chooseError : more ? `Only the first ${items.length} ${plural} are listed.` : undefined
        }
        disabled={disabled}
        slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
      >
        <option value="">Select</option>
        {options.map((item) => (
          <option key={item.id} value={item.id}>
            {item.label}
          </option>
        ))}
      </TextField>
    </Stack>
  );
}
