/**
 * features/feature-09 US-09.2. One reasoned moderation step (triage, decision
 * or appeal outcome). Reasons are required. The intent id is kept for retries
 * of the same submission and renewed after success.
 */

import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormLabel from '@mui/material/FormLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useMutation } from '@tanstack/react-query';
import { errorCode } from '@/lib/api/comm-safety';
import { useContentIntent } from './useContentIntent';
import { MutationError } from '@/components/communication-safety/SafetyStates';
import { TOUCH_TARGET } from '@/components/communication-safety/SafetyStates.helpers';
import { RENEW_INTENT_CODES } from '@/components/communication-safety/errorMessages';

export const REASONS_MAX = 1000;

export interface StepOption<T extends string> {
  value: T;
  label: string;
}

export interface ModerationStepFormProps<T extends string> {
  heading: string;
  description: string;
  outcomeLabel: string;
  options: ReadonlyArray<StepOption<T>>;
  submitLabel: string;
  disabled: boolean;
  submit: (input: { intent_id: string; reasons: string; outcome: T }) => Promise<unknown>;
  onDone: () => void;
  onError: (error: unknown) => void;
}

export function ModerationStepForm<T extends string>(props: ModerationStepFormProps<T>) {
  const { intentFor, forget } = useContentIntent();
  const [outcome, setOutcome] = useState<T | ''>('');
  const [reasons, setReasons] = useState('');
  const [touched, setTouched] = useState(false);
  const mutation = useMutation({
    mutationFn: () => {
      const content = { reasons: reasons.trim(), outcome: outcome as T };
      return props.submit({ intent_id: intentFor(content), ...content });
    },
    onSuccess: () => {
      forget();
      setOutcome('');
      setReasons('');
      setTouched(false);
      props.onDone();
    },
    onError: (error) => {
      const code = errorCode(error);
      if (code && RENEW_INTENT_CODES.has(code)) forget();
      props.onError(error);
    },
  });
  const reasonsMissing = reasons.trim().length === 0;
  const valid = outcome !== '' && !reasonsMissing;

  return (
    <Box
      component="form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setTouched(true);
        if (valid && !props.disabled) mutation.mutate();
      }}
      sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 2, mb: 2 }}
    >
      <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 600 }}>
        {props.heading}
      </Typography>
      <Typography variant="body2" sx={{ mb: 2, color: 'text.secondary' }}>
        {props.description}
      </Typography>
      <FormControl component="fieldset" required error={touched && outcome === ''} sx={{ mb: 2 }}>
        <FormLabel component="legend">{props.outcomeLabel}</FormLabel>
        <RadioGroup value={outcome} onChange={(e) => setOutcome(e.target.value as T)}>
          {props.options.map((o) => (
            <FormControlLabel
              key={o.value}
              value={o.value}
              control={<Radio />}
              label={o.label}
              sx={TOUCH_TARGET}
            />
          ))}
        </RadioGroup>
      </FormControl>
      <TextField
        label="Reasons"
        required
        fullWidth
        multiline
        minRows={3}
        value={reasons}
        onChange={(e) => setReasons(e.target.value.slice(0, REASONS_MAX))}
        onBlur={() => setTouched(true)}
        error={touched && reasonsMissing}
        helperText={
          touched && reasonsMissing
            ? 'Please write the reasons for this step. They are kept with the case.'
            : `${reasons.length} of ${REASONS_MAX} characters`
        }
        inputProps={{ maxLength: REASONS_MAX }}
      />
      <Button
        type="submit"
        variant="contained"
        disabled={props.disabled || mutation.isPending}
        sx={{ ...TOUCH_TARGET, mt: 2 }}
      >
        {mutation.isPending ? 'Saving…' : props.submitLabel}
      </Button>
      <MutationError error={mutation.error} />
    </Box>
  );
}
