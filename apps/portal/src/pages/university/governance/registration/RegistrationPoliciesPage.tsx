import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Box, Button, CircularProgress, MenuItem, Tab, Tabs, TextField, Typography } from '@mui/material';
import { failureText, programmeKeys } from './api';
import { FAMILIES } from './families';
import { PolicyPanel } from './PolicyPanel';

/** J152-J154, J157-J159. The school is the session's; no id is typed. */
export default function RegistrationPoliciesPage() {
  const [id, setId] = useState('workload');
  const [programmeKey, setProgrammeKey] = useState('');
  const family = FAMILIES[id];
  const keys = useQuery({
    queryKey: ['registration-policy-programme-keys'],
    enabled: !!family.perProgramme,
    retry: false,
    queryFn: programmeKeys,
  });
  return (
    <Box sx={{ p: 2 }}>
      <Typography variant="h5" component="h1" sx={{ mb: 1 }}>Registration policies</Typography>
      <Tabs value={id} variant="scrollable" onChange={(_, next: string) => setId(next)} sx={{ mb: 2 }}>
        {Object.entries(FAMILIES).map(([value, f]) => <Tab key={value} value={value} label={f.label} />)}
      </Tabs>
      {family.perProgramme && keys.isLoading && <CircularProgress aria-label="Loading" />}
      {family.perProgramme && keys.isError && (
        <Alert severity="error" role="alert" action={<Button sx={{ minHeight: 48 }} onClick={() => { void keys.refetch(); }}>Retry</Button>}>
          {failureText(keys.error, 'Could not load. Try again.')}
        </Alert>
      )}
      {family.perProgramme && keys.isSuccess && (
        keys.data.length === 0 ? (
          <Alert severity="info">No programme has a programme key yet.</Alert>
        ) : (
          <TextField select fullWidth label="Programme" value={programmeKey} onChange={(e) => setProgrammeKey(e.target.value)} sx={{ mb: 2 }}>
            {keys.data.map((k) => <MenuItem key={k.programme_key} value={k.programme_key}>{k.name} ({k.code})</MenuItem>)}
          </TextField>
        )
      )}
      {(!family.perProgramme || programmeKey) && (
        <PolicyPanel key={`${id}:${programmeKey}`} id={id} family={family} programmeKey={family.perProgramme ? programmeKey : ''} />
      )}
    </Box>
  );
}
