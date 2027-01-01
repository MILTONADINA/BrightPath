/**
 * Feature 32: staff record an application a person handed in. The requisition is
 * picked above; nothing here is a reference that is typed or pasted.
 */
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { submitApplication } from '@/lib/api/recruitment';
import { APPLICATION_FIELDS } from './application-fields';
import { RecruitmentErrorAlert } from './RecruitmentStatus';
import { useRecruitmentAction } from './useRecruitmentIntent';

export function ApplicationEntryForm({ requisitionId }: { requisitionId: string }) {
  const queryClient = useQueryClient();
  const [values, setValues] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);
  const action = useRecruitmentAction(() => queryClient.invalidateQueries({ queryKey: ['recruitment', 'inbox'] }));

  const fields = Object.fromEntries(
    APPLICATION_FIELDS.map(({ key }) => [key, (values[key] ?? '').trim()]).filter(([, value]) => value),
  );

  const submit = async () => {
    setSaved(false);
    const done = await action.run(`apply:${requisitionId}:${JSON.stringify(fields)}`, (intent) =>
      submitApplication(requisitionId, fields, intent));
    if (done) {
      setValues({});
      setSaved(true);
    }
  };

  return (
    <Paper
      component="form"
      aria-label="Enter an application"
      sx={{ p: 2, display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' } }}
      onSubmit={(event: React.FormEvent) => { event.preventDefault(); void submit(); }}
    >
      <Typography component="h2" variant="h6" sx={{ gridColumn: '1 / -1' }}>Enter an application</Typography>
      {action.error !== null && (
        <Box sx={{ gridColumn: '1 / -1' }}><RecruitmentErrorAlert error={action.error} /></Box>
      )}
      {saved && <Alert severity="success" sx={{ gridColumn: '1 / -1' }}>Application recorded.</Alert>}
      {APPLICATION_FIELDS.map(({ key, label }) => (
        <TextField
          key={key}
          label={label}
          value={values[key] ?? ''}
          onChange={(event) => { setSaved(false); setValues((prev) => ({ ...prev, [key]: event.target.value })); }}
        />
      ))}
      <Button type="submit" variant="contained" sx={{ justifySelf: 'start' }} disabled={!fields.full_name || action.busy !== null}>
        Record application
      </Button>
    </Paper>
  );
}
