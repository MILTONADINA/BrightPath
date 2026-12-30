import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import { SchoolSelect } from '@/components/school-record/SchoolSelect';
import { actionFailure } from '@/lib/api/school-record-errors';
import { createHostel } from '@/lib/api/tertiary-accommodation';
import { useHostelAction } from './useHostelAction';

export function CreateHostelForm() {
  const [school, setSchool] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const create = useHostelAction(() => {
    setCode('');
    setName('');
  });
  const ready = Boolean(school && code.trim() && name.trim());

  return (
    <Box
      component="form"
      sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}
      onSubmit={(event) => {
        event.preventDefault();
        if (!ready) return;
        create.mutate(() =>
          createHostel({
            organization_id: school,
            hostel_code: code.trim(),
            hostel_name: name.trim(),
          })
        );
      }}
    >
      <SchoolSelect value={school} onChange={setSchool} />
      <TextField
        label="Hostel code"
        value={code}
        onChange={(event) => setCode(event.target.value)}
        required
      />
      <TextField
        label="Hostel name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        required
      />
      {create.isError && (
        <Alert severity="error" role="alert">
          {actionFailure(create.error)}
        </Alert>
      )}
      <Button
        type="submit"
        variant="contained"
        disabled={!ready || create.isPending}
        sx={{ minHeight: 48 }}
      >
        Add hostel
      </Button>
    </Box>
  );
}
