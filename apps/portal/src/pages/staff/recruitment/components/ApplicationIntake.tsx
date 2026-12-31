/**
 * FR-021: HR records an application received by the school. There is no public
 * form here and no file field.
 */
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import { submitApplication } from '@/lib/api/recruitment';
import { RecruitmentErrorAlert } from './RecruitmentStatus';
import { useRecruitmentAction } from './useRecruitmentIntent';

const FIELDS = [
  ['full_name', 'Full name'],
  ['contact_email', 'Contact email'],
  ['contact_phone', 'Contact phone'],
  ['employment_history', 'Employment history'],
  ['qualifications', 'Qualifications'],
  ['availability', 'Availability'],
] as const;

const LONG = new Set<string>(['employment_history', 'qualifications']);

export function ApplicationIntake({ requisitionId }: { requisitionId: string }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({});
  const action = useRecruitmentAction(() => queryClient.invalidateQueries({ queryKey: ['recruitment'] }));
  const fields = Object.fromEntries(
    Object.entries(values).map(([k, v]) => [k, v.trim()]).filter(([, v]) => v !== ''),
  );

  const submit = async () => {
    const result = await action.run(
      `apply:${requisitionId}:${JSON.stringify(fields)}`,
      (intent) => submitApplication(requisitionId, fields, intent),
    );
    if (result) {
      setValues({});
      setOpen(false);
      setSaved(true);
    }
  };

  return (
    <Box>
      {!open && (
        <Button variant="contained" sx={{ minHeight: 48 }} onClick={() => { setOpen(true); setSaved(false); }}>
          Record an application
        </Button>
      )}
      {saved && <Alert severity="success" role="status" sx={{ mt: 1 }}>Application recorded.</Alert>}
      {open && (
        <Paper sx={{ p: 2 }}>
          {action.error !== null && <RecruitmentErrorAlert error={action.error} />}
          <Box
            component="form"
            aria-label="Application intake"
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              void submit();
            }}
            sx={{ display: 'grid', gap: 2 }}
          >
            {FIELDS.map(([key, label]) => (
              <TextField
                key={key}
                label={label}
                value={values[key] ?? ''}
                onChange={(event) => setValues((prev) => ({ ...prev, [key]: event.target.value }))}
                multiline={LONG.has(key)}
                minRows={LONG.has(key) ? 2 : undefined}
              />
            ))}
            <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
              <Button onClick={() => setOpen(false)} disabled={action.busy !== null}>Cancel</Button>
              <Button type="submit" variant="contained" disabled={action.busy !== null || Object.keys(fields).length === 0}>
                Save application
              </Button>
            </Box>
          </Box>
        </Paper>
      )}
    </Box>
  );
}
