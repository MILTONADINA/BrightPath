/**
 * features/feature-09 US-09.3. A generic emergency step form: zero or more
 * required text fields plus a confirm button. Each submission keeps its intent
 * id across retries and renews it after success.
 */

import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useMutation } from '@tanstack/react-query';
import { errorCode } from '@/lib/api/comm-safety';
import { useIntent } from '@/components/communication-safety/hooks';
import { MutationError } from '@/components/communication-safety/SafetyStates';
import { TOUCH_TARGET } from '@/components/communication-safety/SafetyStates.helpers';
import { RENEW_INTENT_CODES } from '@/components/communication-safety/errorMessages';
import { EMERGENCY_PANEL } from './emergencyTheme';

export interface EmergencyField {
  name: string;
  label: string;
  help: string;
  minLength?: number;
  maxLength: number;
  multiline?: boolean;
  /** Optional fields may be left empty. */
  optional?: boolean;
  validate?: (value: string) => string | null;
}

export interface EmergencyStepFormProps<R> {
  heading: string;
  description: string;
  fields: readonly EmergencyField[];
  submitLabel: string;
  danger?: boolean;
  disabled: boolean;
  submit: (intentId: string, values: Record<string, string>) => Promise<R>;
  onDone: (result: R) => void;
}

function fieldError(f: EmergencyField, raw: string): string | null {
  const value = raw.trim();
  if (value === '') return f.optional ? null : `Please fill in: ${f.label.toLowerCase()}.`;
  if (f.minLength && value.length < f.minLength) {
    return `Please write at least ${f.minLength} characters.`;
  }
  return f.validate ? f.validate(value) : null;
}

export function EmergencyStepForm<R>(props: EmergencyStepFormProps<R>) {
  const { intentId, renew } = useIntent();
  const [values, setValues] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState(false);
  const errors = Object.fromEntries(props.fields.map((f) => [f.name, fieldError(f, values[f.name] ?? '')]));
  const valid = Object.values(errors).every((e) => e === null);

  const mutation = useMutation({
    mutationFn: () =>
      props.submit(
        intentId,
        Object.fromEntries(props.fields.map((f) => [f.name, (values[f.name] ?? '').trim()])),
      ),
    onSuccess: (result) => {
      renew();
      setValues({});
      setTouched(false);
      props.onDone(result);
    },
    onError: (error) => {
      const code = errorCode(error);
      if (code && RENEW_INTENT_CODES.has(code)) renew();
    },
  });

  return (
    <Box
      component="form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setTouched(true);
        if (valid && !props.disabled) mutation.mutate();
      }}
      sx={EMERGENCY_PANEL}
    >
      <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 700 }}>
        {props.heading}
      </Typography>
      <Typography variant="body2" sx={{ mb: 2 }}>
        {props.description}
      </Typography>
      {props.fields.map((f) => (
        <TextField
          key={f.name}
          label={f.label}
          required={!f.optional}
          fullWidth
          multiline={f.multiline}
          minRows={f.multiline ? 3 : undefined}
          value={values[f.name] ?? ''}
          onChange={(e) =>
            setValues((v) => ({ ...v, [f.name]: e.target.value.slice(0, f.maxLength) }))
          }
          error={touched && errors[f.name] !== null}
          helperText={touched && errors[f.name] ? errors[f.name] : f.help}
          inputProps={{ maxLength: f.maxLength }}
          sx={{ mb: 2 }}
        />
      ))}
      <Button
        type="submit"
        variant="contained"
        color={props.danger ? 'error' : 'primary'}
        disabled={props.disabled || mutation.isPending}
        sx={TOUCH_TARGET}
      >
        {mutation.isPending ? 'Saving…' : props.submitLabel}
      </Button>
      <MutationError error={mutation.error} />
    </Box>
  );
}
