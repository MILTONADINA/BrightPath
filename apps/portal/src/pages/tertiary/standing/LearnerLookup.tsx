/**
 * Learner reference entry for the staff decision pages. The backend authorizes every
 * read and write against the learner's school (ADR-006); this field only selects which
 * learner to ask about.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import { isUuid } from '@/hooks/useAcademicDecisions';

export function LearnerLookup({
  label = 'Learner ID',
  onSelect,
}: {
  label?: string;
  onSelect: (studentId: string) => void;
}) {
  const [value, setValue] = useState('');
  const [touched, setTouched] = useState(false);
  const valid = isUuid(value);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (valid) onSelect(value.trim());
  };

  return (
    <Box component="form" onSubmit={submit} sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', flexWrap: 'wrap' }}>
      <TextField size="small" label={label} value={value} onChange={(e) => setValue(e.target.value)}
        error={touched && !valid}
        helperText={touched && !valid ? 'Enter the learner record ID (UUID).' : ' '}
        sx={{ minWidth: { xs: '100%', sm: 360 } }} />
      <Button type="submit" variant="outlined">Show decisions</Button>
    </Box>
  );
}
