/**
 * Labelled inputs for feature 18 forms. Each control has a visible label tied
 * to it, its own help text, and an error message announced through
 * aria-describedby (WCAG 2.2 AA 1.3.1, 3.3.1, 3.3.2). Selects are native, so
 * they work with every keyboard and screen reader.
 */
import TextField from '@mui/material/TextField';

interface BaseProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  help?: string;
  required?: boolean;
  disabled?: boolean;
}

export function TextInput(
  props: BaseProps & {
    multiline?: boolean;
    maxLength?: number;
    inputMode?: 'text' | 'decimal' | 'numeric';
    placeholder?: string;
  },
) {
  return (
    <TextField
      id={props.id}
      label={props.label}
      value={props.value}
      onChange={(event) => props.onChange(event.target.value)}
      error={Boolean(props.error)}
      helperText={props.error ?? props.help}
      required={props.required}
      disabled={props.disabled}
      multiline={props.multiline}
      minRows={props.multiline ? 2 : undefined}
      placeholder={props.placeholder}
      fullWidth
      margin="normal"
      autoComplete="off"
      slotProps={{
        htmlInput: {
          maxLength: props.maxLength,
          inputMode: props.inputMode,
          'aria-invalid': props.error ? true : undefined,
        },
      }}
    />
  );
}

export function SelectInput(
  props: BaseProps & { options: ReadonlyArray<readonly [string, string]>; placeholder: string },
) {
  return (
    <TextField
      id={props.id}
      select
      label={props.label}
      value={props.value}
      onChange={(event) => props.onChange(event.target.value)}
      error={Boolean(props.error)}
      helperText={props.error ?? props.help}
      required={props.required}
      disabled={props.disabled}
      fullWidth
      margin="normal"
      slotProps={{
        select: { native: true },
        inputLabel: { shrink: true },
        htmlInput: { 'aria-invalid': props.error ? true : undefined },
      }}
    >
      <option value="">{props.placeholder}</option>
      {props.options.map(([value, label]) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </TextField>
  );
}
