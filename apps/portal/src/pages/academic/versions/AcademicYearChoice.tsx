/**
 * The academic year of the school, chosen from the server's list, and on the
 * calendar screen created there (FR-003.a). No id is typed. Both need the
 * school calendar capability; the control is not the authorization.
 */
import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useIsOperationAdmitted } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { useUnsavedDraft } from '@/components/unsaved-input/useUnsavedDraft';
import { createAcademicYear, fetchAcademicYears, SETUP_PAGE } from '@/lib/api/academic-setup';
import { academicFailure, newAcademicIntentId } from '@/lib/api/academic-versions';
import { AcademicFailureNotice } from './AcademicVersionStates';
import { SignedInOnly } from './SignedInOnly';

const DAY = /^\d{4}-\d{2}-\d{2}$/;

interface YearChoiceProps {
  value: string;
  onChange: (yearId: string) => void;
  online: boolean;
  /** Offer "create academic year" beside the list (the calendar screen). */
  allowCreate?: boolean;
}

export function AcademicYearChoice(props: YearChoiceProps) {
  return (
    <SignedInOnly>
      <AdmittedYearChoice {...props} />
    </SignedInOnly>
  );
}

function AdmittedYearChoice({ value, onChange, online, allowCreate }: YearChoiceProps) {
  const admitted = useIsOperationAdmitted('BP-ACADEMIC-CALENDAR-001');
  const years = useQuery({
    queryKey: ['academic-years-choice'],
    enabled: admitted && online,
    queryFn: fetchAcademicYears,
    retry: false,
  });
  if (!admitted)
    return (
      <Alert severity="info" role="note" sx={{ mb: 2 }}>
        Choosing an academic year needs the school calendar permission.
      </Alert>
    );
  const rows = years.data?.data ?? [];
  return (
    <Box sx={{ mb: 2, maxWidth: 640 }}>
      {years.isError && <AcademicFailureNotice failure={academicFailure(years.error)} />}
      <TextField
        select
        fullWidth
        label="Academic year"
        value={rows.some((year) => year.id === value) ? value : ''}
        onChange={(e) => onChange(e.target.value)}
        helperText={years.isSuccess && rows.length === 0 ? 'No academic year yet.' : undefined}
      >
        {rows.map((year) => (
          <MenuItem key={year.id} value={year.id}>
            {year.name} ({year.start_date} to {year.end_date})
          </MenuItem>
        ))}
      </TextField>
      {years.data?.meta.hasMore && (
        <Typography variant="body2" role="status">
          Showing the newest {SETUP_PAGE} years.
        </Typography>
      )}
      {allowCreate && <CreateYearForm online={online} onCreated={onChange} />}
    </Box>
  );
}

function CreateYearForm({ online, onCreated }: { online: boolean; onCreated: (yearId: string) => void }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  // One intent per reviewed draft: a retry reuses it, an edit replaces it.
  const [intent, setIntent] = useState(newAcademicIntentId);
  const create = useMutation({ mutationFn: createAcademicYear });
  const markSaved = useUnsavedDraft({ name, startDate, endDate }, create.isPending);
  const edit = (set: (next: string) => void) => (e: { target: { value: string } }) => {
    set(e.target.value);
    setIntent(newAcademicIntentId());
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    if (!name.trim()) return setFormError('Enter the year name.');
    if (!DAY.test(startDate) || !DAY.test(endDate)) return setFormError('Enter both days as YYYY-MM-DD.');
    create.mutate(
      { intent_id: intent, name: name.trim(), start_date: startDate, end_date: endDate },
      {
        onSuccess: (year) => {
          markSaved({ name: '', startDate: '', endDate: '' });
          setName('');
          setStartDate('');
          setEndDate('');
          setIntent(newAcademicIntentId());
          // Choose the new year once the list holds it.
          void queryClient
            .invalidateQueries({ queryKey: ['academic-years-choice'] })
            .then(() => onCreated(year.id));
        },
      },
    );
  };

  return (
    <Box component="form" noValidate onSubmit={submit} aria-label="Create academic year" sx={{ mt: 2 }}>
      <Typography component="h2" variant="h6" gutterBottom>
        Create academic year
      </Typography>
      <Stack spacing={2}>
        <TextField label="Year name" value={name} onChange={edit(setName)} inputProps={{ maxLength: 100 }} />
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <TextField label="First day (YYYY-MM-DD)" value={startDate} onChange={edit(setStartDate)} fullWidth />
          <TextField label="Last day (YYYY-MM-DD)" value={endDate} onChange={edit(setEndDate)} fullWidth />
        </Stack>
        {formError && (
          <Alert severity="error" role="alert">
            {formError}
          </Alert>
        )}
        {create.isError && <AcademicFailureNotice failure={academicFailure(create.error)} />}
        <Button type="submit" variant="outlined" disabled={!online || create.isPending}>
          {create.isPending ? 'Creating…' : 'Create year'}
        </Button>
      </Stack>
    </Box>
  );
}
