/**
 * Choose the configured session to open: cohort, local calendar date and one of
 * the configured_session_ids of the published policy (FR-017). The date is a
 * plain YYYY-MM-DD value; it is never converted through a timestamp.
 */
import { useState } from 'react';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import type { OpenRequest } from './useConfiguredMarking';

export interface CohortOption {
  id: string;
  label: string;
}

interface SessionPickerProps {
  cohorts: CohortOption[];
  configuredSessionIds: string[];
  defaultDate: string;
  initialCohortId?: string;
  busy: boolean;
  onOpen: (req: OpenRequest) => void;
}

export function SessionPicker({
  cohorts,
  configuredSessionIds,
  defaultDate,
  initialCohortId,
  busy,
  onOpen,
}: SessionPickerProps) {
  const [cohortId, setCohortId] = useState(initialCohortId ?? '');
  const [sessionDate, setSessionDate] = useState(defaultDate);
  const [configuredSessionId, setConfiguredSessionId] = useState('');
  const ready = Boolean(cohortId && /^\d{4}-\d{2}-\d{2}$/.test(sessionDate) && configuredSessionId);

  return (
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { sm: 'center' } }}>
      <TextField
        select
        label="Class"
        value={cohortId}
        onChange={(e) => setCohortId(e.target.value)}
        sx={{ minWidth: 200 }}
        size="small"
      >
        {cohorts.map((c) => (
          <MenuItem key={c.id} value={c.id}>
            {c.label}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        type="date"
        label="Date"
        value={sessionDate}
        onChange={(e) => setSessionDate(e.target.value)}
        size="small"
        slotProps={{ inputLabel: { shrink: true } }}
      />
      <TextField
        select
        label="Session"
        value={configuredSessionId}
        onChange={(e) => setConfiguredSessionId(e.target.value)}
        sx={{ minWidth: 160 }}
        size="small"
      >
        {configuredSessionIds.map((id) => (
          <MenuItem key={id} value={id}>
            {id}
          </MenuItem>
        ))}
      </TextField>
      <Button
        variant="contained"
        disabled={!ready || busy}
        onClick={() => onOpen({ cohortId, sessionDate, configuredSessionId })}
      >
        Open session
      </Button>
    </Stack>
  );
}
