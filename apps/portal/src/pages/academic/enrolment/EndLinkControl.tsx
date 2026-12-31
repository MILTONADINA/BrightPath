/** Ending a published link (feature 96 FR-013.c): a reason is asked for, then sent. */
import { useState } from 'react';
import { Button, Stack, TextField } from '@mui/material';
import type { SectionLink } from '@/lib/api/cohort-section-links';

/** The stored record of an ended link; null for a link nobody ended. */
export function endedRecord(link: SectionLink): string | null {
  if (!link.ended_at) return null;
  const who = link.ended_by_name ?? 'a person with no recorded name';
  return `Ended ${link.ended_at.slice(0, 10)} by ${who}: ${link.end_reason}`;
}

export function EndLinkControl({
  name,
  disabled,
  onEnd,
}: {
  name: string;
  disabled: boolean;
  onEnd: (reason: string) => void;
}) {
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState('');
  if (!asking) {
    return (
      <Button
        variant="outlined"
        disabled={disabled}
        aria-label={`End ${name}`}
        onClick={() => setAsking(true)}
        sx={{ minHeight: 48 }}
      >
        End link
      </Button>
    );
  }
  return (
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ width: '100%' }}>
      <TextField
        label="Reason for ending"
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        inputProps={{ maxLength: 500 }}
        required
      />
      <Button
        variant="contained"
        disabled={disabled || !reason.trim()}
        onClick={() => onEnd(reason.trim())}
        sx={{ minHeight: 48 }}
      >
        Confirm end
      </Button>
    </Stack>
  );
}
