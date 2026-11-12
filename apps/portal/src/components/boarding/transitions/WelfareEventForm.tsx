/**
 * Record a confidential welfare support event (US-06.9, FR-009). The detail is
 * sent only to the server; it is never put in a toast, log or analytics event,
 * and the field is cleared once the server confirms. Recording support grants
 * no disciplinary or clinical authority; escalation is a separate process.
 */

import { useState, type FormEvent } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useRecordWelfareEvent } from '@/hooks/useBoarding/use-welfare-events';
import {
  WELFARE_CATEGORY_LABELS,
  WELFARE_EVENT_CATEGORIES,
  type RecordWelfareEventInput,
  type WelfareEventCategory,
} from '@/lib/api/boarding/welfare-events';
import { AttemptStatus } from './AttemptStatus';
import { BOARDING_COPY } from './messages';
import { useAttemptSubmit } from './useAttemptSubmit';

export function WelfareEventForm({ learnerId, online }: { learnerId: string; online: boolean }) {
  const mutation = useRecordWelfareEvent();
  const [category, setCategory] = useState<WelfareEventCategory | ''>('');
  const [detail, setDetail] = useState('');
  const [touched, setTouched] = useState(false);
  const { attempt, submit, retry, frozen } = useAttemptSubmit<RecordWelfareEventInput>(mutation, online, () => {
    setDetail('');
    setCategory('');
    setTouched(false);
  });

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (!category || !detail.trim()) return;
    submit({ learner_id: learnerId, category, detail: detail.trim() });
  };

  return (
    <Box component="form" noValidate onSubmit={onSubmit} aria-labelledby="welfare-form-heading">
      <Typography id="welfare-form-heading" variant="h6" component="h2" sx={{ mb: 1 }}>
        Record a support event
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Only the welfare audience can see this. It is not a disciplinary or clinical record, and
        escalation is a separate process.
      </Typography>
      <Stack spacing={2}>
        <TextField
          select
          label="Support category"
          value={category}
          onChange={(e) => setCategory(e.target.value as WelfareEventCategory)}
          error={touched && !category}
          helperText={touched && !category ? 'Choose a category' : ' '}
          disabled={frozen}
          required
        >
          {WELFARE_EVENT_CATEGORIES.map((value) => (
            <MenuItem key={value} value={value}>
              {WELFARE_CATEGORY_LABELS[value]}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          label="Support detail"
          value={detail}
          onChange={(e) => setDetail(e.target.value)}
          error={touched && !detail.trim()}
          helperText={touched && !detail.trim() ? 'Enter the support detail' : ' '}
          slotProps={{ htmlInput: { maxLength: 2000, autoComplete: 'off', spellCheck: false } }}
          disabled={frozen}
          required
          multiline
          minRows={3}
        />
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button type="submit" variant="contained" disabled={!online || frozen} sx={{ minHeight: 48 }}>
            Record support event
          </Button>
          {attempt.outcome?.kind === 'success' && (
            <Button onClick={attempt.reset} sx={{ minHeight: 48 }}>
              Record another
            </Button>
          )}
        </Box>
      </Stack>
      <AttemptStatus
        outcome={attempt.outcome}
        successText={BOARDING_COPY.welfareRecorded}
        retrying={mutation.isPending}
        onRetry={retry}
        onStartAgain={attempt.reset}
        hideReference
      />
    </Box>
  );
}
