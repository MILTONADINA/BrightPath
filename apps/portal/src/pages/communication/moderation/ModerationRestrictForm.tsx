/**
 * features/feature-09 US-09.2 (FR-010). Impose a reasoned, time-bound
 * restriction under a violation decision: scope, duration, conditions, notice
 * to the restricted party and reasons are all required.
 */

import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useMutation } from '@tanstack/react-query';
import { errorCode } from '@/lib/api/comm-safety';
import {
  RESTRICTION_MAX_HOURS,
  type RestrictionScope,
  restrictUnderDecision,
} from '@/lib/api/comm-moderation';
import { useContentIntent } from './useContentIntent';
import { MutationError } from '@/components/communication-safety/SafetyStates';
import { TOUCH_TARGET } from '@/components/communication-safety/SafetyStates.helpers';
import { RENEW_INTENT_CODES } from '@/components/communication-safety/errorMessages';

const SCOPE_LABELS: Record<RestrictionScope, string> = {
  message: 'Hide the reported message',
  conversation_send: 'Stop sending in this conversation',
};

const TEXT_MAX = 1000;

export interface ModerationRestrictFormProps {
  decisionId: string;
  reviewedVersion: number;
  disabled: boolean;
  onDone: () => void;
  onError: (error: unknown) => void;
}

export function ModerationRestrictForm({ decisionId, reviewedVersion, disabled, onDone, onError }: ModerationRestrictFormProps) {
  const { intentFor, forget } = useContentIntent();
  const [scope, setScope] = useState<RestrictionScope | ''>('');
  const [hours, setHours] = useState('');
  const [conditions, setConditions] = useState('');
  const [notice, setNotice] = useState('');
  const [reasons, setReasons] = useState('');
  const [touched, setTouched] = useState(false);
  const duration = Number.parseInt(hours, 10);
  const durationValid = Number.isInteger(duration) && duration >= 1 && duration <= RESTRICTION_MAX_HOURS;
  const valid =
    scope !== '' && durationValid && conditions.trim() !== '' && notice.trim() !== '' && reasons.trim() !== '';

  const mutation = useMutation({
    mutationFn: () => {
      // The decision is part of the key: one content under one decision.
      const content = {
        scope: scope as RestrictionScope,
        duration_hours: duration,
        conditions: conditions.trim(),
        notice: notice.trim(),
        reasons: reasons.trim(),
        reviewed_version: reviewedVersion,
      };
      return restrictUnderDecision(decisionId, {
        intent_id: intentFor({ decisionId, ...content }),
        ...content,
      });
    },
    onSuccess: () => {
      forget();
      onDone();
    },
    onError: (error) => {
      const code = errorCode(error);
      if (code && RENEW_INTENT_CODES.has(code)) forget();
      onError(error);
    },
  });

  const text = (label: string, value: string, set: (v: string) => void, help: string) => (
    <TextField
      label={label}
      required
      fullWidth
      multiline
      minRows={2}
      value={value}
      onChange={(e) => set(e.target.value.slice(0, TEXT_MAX))}
      error={touched && value.trim() === ''}
      helperText={touched && value.trim() === '' ? `Please fill in: ${label.toLowerCase()}.` : help}
      inputProps={{ maxLength: TEXT_MAX }}
      sx={{ mb: 2 }}
    />
  );

  return (
    <Box
      component="form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setTouched(true);
        if (valid && !disabled) mutation.mutate();
      }}
      sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 2, mb: 2 }}
    >
      <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 600 }}>
        Restriction
      </Typography>
      <Typography variant="body2" sx={{ mb: 2, color: 'text.secondary' }}>
        The restricted person is told what is restricted, why, for how long and how to appeal.
      </Typography>
      <TextField
        select
        label="What is restricted"
        required
        fullWidth
        value={scope}
        onChange={(e) => setScope(e.target.value as RestrictionScope)}
        error={touched && scope === ''}
        sx={{ mb: 2 }}
      >
        {(Object.keys(SCOPE_LABELS) as RestrictionScope[]).map((s) => (
          <MenuItem key={s} value={s} sx={TOUCH_TARGET}>
            {SCOPE_LABELS[s]}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        label="Duration in hours"
        required
        type="number"
        fullWidth
        value={hours}
        onChange={(e) => setHours(e.target.value)}
        error={touched && !durationValid}
        helperText={
          touched && !durationValid
            ? `Enter a whole number of hours from 1 to ${RESTRICTION_MAX_HOURS}.`
            : 'The restriction ends after this time.'
        }
        inputProps={{ min: 1, max: RESTRICTION_MAX_HOURS, step: 1, inputMode: 'numeric' }}
        sx={{ mb: 2 }}
      />
      {text('Conditions', conditions, setConditions, 'What the person must do, in plain language.')}
      {text('Notice to the restricted person', notice, setNotice, 'Shown to the restricted person.')}
      {text('Reasons', reasons, setReasons, 'Kept with the case.')}
      <Button type="submit" variant="contained" disabled={disabled || mutation.isPending} sx={TOUCH_TARGET}>
        {mutation.isPending ? 'Saving…' : 'Impose restriction'}
      </Button>
      <MutationError error={mutation.error} />
    </Box>
  );
}
