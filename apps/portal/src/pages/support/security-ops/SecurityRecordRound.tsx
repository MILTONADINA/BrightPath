/** Feature 33 AC-J130-4: a guard records an observation for a school they hold the grant at. */
import { useState } from 'react';
import { Alert, Button, MenuItem, Stack, TextField } from '@mui/material';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined';
import { useGuardRoundSchools, useRecordGuardRound } from '@/hooks/useSecurityGuardRounds';
import { securityOpsSaveFailureText, useSecurityOpsIntents } from './security-ops-shared';
import { SecurityOpsLoading, SecurityOpsPage, SecurityOpsRefusal } from './SecurityOpsStates';

export default function SecurityRecordRound() {
  const schools = useGuardRoundSchools();
  const record = useRecordGuardRound();
  const intentFor = useSecurityOpsIntents();
  const [picked, setPicked] = useState('');
  const [checkpoint, setCheckpoint] = useState('');
  const [status, setStatus] = useState<'clear' | 'issue'>('clear');
  const [notes, setNotes] = useState('');
  const held = schools.data?.data ?? [];
  const schoolId = held.length === 1 ? held[0].id : picked;
  return (
    <SecurityOpsPage
      title="Record a guard round"
      description="One observation at a checkpoint, recorded for your school."
      errors={[schools.error]}
    >
      {schools.isLoading ? (
        <SecurityOpsLoading label="Loading your schools" />
      ) : schools.isError ? (
        <SecurityOpsRefusal load error={schools.error} onRetry={() => void schools.refetch()} />
      ) : (
        <Stack
          component="form"
          spacing={2}
          aria-label="Record a guard round"
          onSubmit={(event) => {
            event.preventDefault();
            const content = {
              checkpoint: checkpoint.trim(),
              status,
              ...(notes.trim() ? { notes: notes.trim() } : {}),
            };
            const saved = { schoolId, ...content };
            record.mutate(
              { ...saved, id: intentFor(saved) },
              {
                onSuccess: () => {
                  intentFor.forget(saved);
                  setCheckpoint('');
                  setNotes('');
                  setStatus('clear');
                },
              }
            );
          }}
        >
          {held.length > 1 && (
            <TextField
              select
              required
              label="School"
              value={picked}
              onChange={(e) => setPicked(e.target.value)}
            >
              {held.map((school) => (
                <MenuItem key={school.id} value={school.id}>
                  {school.name}
                </MenuItem>
              ))}
            </TextField>
          )}
          <TextField
            required
            label="Checkpoint"
            value={checkpoint}
            onChange={(e) => setCheckpoint(e.target.value)}
            slotProps={{ htmlInput: { maxLength: 255 } }}
          />
          <TextField
            select
            label="What was seen"
            value={status}
            onChange={(e) => setStatus(e.target.value as 'clear' | 'issue')}
          >
            <MenuItem value="clear">Nothing to report</MenuItem>
            <MenuItem value="issue">Something to report</MenuItem>
          </TextField>
          <TextField
            label="Notes"
            multiline
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            slotProps={{ htmlInput: { maxLength: 2000 } }}
          />
          <Button
            type="submit"
            variant="contained"
            disabled={!schoolId || !checkpoint.trim() || record.isPending}
            sx={{ minHeight: 48 }}
          >
            Save observation
          </Button>
          {record.isSuccess && (
            <Alert severity="success" icon={<CheckCircleOutlineIcon fontSize="inherit" />}>
              Observation saved.
            </Alert>
          )}
          {record.isError && (
            <Alert severity="error" role="alert">
              {securityOpsSaveFailureText(record.error)}
            </Alert>
          )}
        </Stack>
      )}
    </SecurityOpsPage>
  );
}
