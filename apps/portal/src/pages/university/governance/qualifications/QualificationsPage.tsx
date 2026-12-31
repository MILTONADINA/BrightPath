import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  Box,
  CircularProgress,
  MenuItem,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import { FAMILIES, programmes, type FamilyId } from './api';
import { LoadProblem } from './LoadProblem';
import { PolicySection } from './PolicySection';
import { RecordsSection } from './RecordsSection';

/** J150, J151, J155, J156. The school is the session's; no id is typed. */
export default function QualificationsPage() {
  const [familyId, setFamilyId] = useState<FamilyId>('lecturer_qualification');
  const [programmeId, setProgrammeId] = useState('');
  const family = FAMILIES.find((f) => f.id === familyId) ?? FAMILIES[0];
  const list = useQuery({
    queryKey: ['qualification-programmes'],
    retry: false,
    queryFn: programmes,
  });
  return (
    <Box sx={{ p: 2 }}>
      <Typography variant="h5" component="h1" sx={{ mb: 1 }}>
        Qualification records
      </Typography>
      <Tabs
        value={familyId}
        variant="scrollable"
        onChange={(_, next: FamilyId) => setFamilyId(next)}
        sx={{ mb: 2 }}
      >
        {FAMILIES.map((f) => (
          <Tab key={f.id} value={f.id} label={f.label} />
        ))}
      </Tabs>
      {list.isPending && <CircularProgress aria-label="Loading" />}
      {list.isError && <LoadProblem error={list.error} retry={() => void list.refetch()} />}
      {list.isSuccess &&
        (list.data.data.length === 0 ? (
          <Alert severity="info">No academic programme is active.</Alert>
        ) : (
          <TextField
            select
            fullWidth
            label="Programme"
            value={programmeId}
            onChange={(e) => setProgrammeId(e.target.value)}
            helperText={list.data.next_cursor ? 'Only the first 100 are listed.' : undefined}
            sx={{ mb: 2 }}
          >
            {list.data.data.map((p) => (
              <MenuItem key={p.id} value={p.id}>
                {p.label}
              </MenuItem>
            ))}
          </TextField>
        ))}
      {programmeId && (
        <Box key={`${familyId}:${programmeId}`} sx={{ display: 'grid', gap: 3 }}>
          <PolicySection family={familyId} programmeId={programmeId} />
          <RecordsSection family={familyId} personLabel={family.person} programmeId={programmeId} />
        </Box>
      )}
    </Box>
  );
}
