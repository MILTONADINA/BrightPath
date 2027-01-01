import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Box, MenuItem, Stack, Tab, Tabs, TextField, Typography } from '@mui/material';
import { useAuth } from '@/contexts/AuthContext';
import { loadProgrammes } from './policy-api';
import { PolicyFamilyPanel } from './PolicyFamilyPanel';
import { LoadFailure } from './DraftsList';
import { FAMILIES } from './families';

/** Research and examination policies of one programme (feature 77 FR-030). */
export default function ResearchPoliciesPage() {
  const organizationId = useAuth().getCurrentOrganizationId();
  const programmes = useQuery({
    queryKey: ['research-policy-programmes', organizationId],
    enabled: !!organizationId,
    retry: false,
    queryFn: () => loadProgrammes(organizationId ?? ''),
  });
  // A choice belongs to the school it was made in.
  const [choice, setChoice] = useState({ school: '', programme: '' });
  const programmeId = choice.school === organizationId ? choice.programme : '';
  const [family, setFamily] = useState('decision_vocabularies');
  if (!organizationId) return <Alert severity="info">Select a school to continue.</Alert>;
  return (
    <Box sx={{ p: 2 }}>
      <Typography variant="h5" component="h1" sx={{ mb: 2 }}>
        Research and examination policies
      </Typography>
      <Stack spacing={2}>
        <TextField
          select
          fullWidth
          label="Programme"
          value={programmeId}
          onChange={(e) => setChoice({ school: organizationId, programme: e.target.value })}
        >
          {(programmes.data ?? []).map((p) => (
            <MenuItem key={p.id} value={p.id}>
              {p.name} ({p.code})
            </MenuItem>
          ))}
        </TextField>
        {programmes.isError && (
          <LoadFailure error={programmes.error} onRetry={() => void programmes.refetch()} />
        )}
        {programmes.data?.length === 0 && (
          <Typography color="text.secondary">No programme exists yet. Add one first.</Typography>
        )}
        <Tabs value={family} onChange={(_, next: string) => setFamily(next)} variant="scrollable">
          {Object.entries(FAMILIES).map(([value, f]) => (
            <Tab key={value} value={value} label={f.label} sx={{ minHeight: 48 }} />
          ))}
        </Tabs>
        {programmeId && (
          <PolicyFamilyPanel
            key={`${organizationId}:${family}:${programmeId}`}
            family={family}
            scope={{ organization_id: organizationId, programme_id: programmeId }}
          />
        )}
      </Stack>
    </Box>
  );
}
