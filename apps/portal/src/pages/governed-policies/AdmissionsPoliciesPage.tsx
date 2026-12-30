import { useState } from 'react';
import { Alert, Box, Stack, Tab, Tabs, Typography } from '@mui/material';
import { useAdmissionsOrganization } from '@/pages/admissions/components/useAdmissionsRead';
import { LeadPolicyPanel } from './LeadPolicyPanel';
import { PublicationPanel } from './PublicationPanel';
import { PUBLICATION_KINDS } from './publication-kinds';

export default function AdmissionsPoliciesPage() {
  const school = useAdmissionsOrganization();
  const [tab, setTab] = useState(0);
  if (!school) {
    return <Alert severity="warning">This account names no school.</Alert>;
  }
  // The tab after the publication kinds is the lead policy (J121).
  const def = PUBLICATION_KINDS[tab];
  return (
    <Box component="main" sx={{ p: { xs: 2, md: 3 }, maxWidth: 900, mx: 'auto' }}>
      <Stack spacing={2}>
        <Typography variant="h4" component="h1">
          Admissions policies
        </Typography>
        <Tabs value={tab} onChange={(_, next: number) => setTab(next)} variant="scrollable">
          {PUBLICATION_KINDS.map((k) => (
            <Tab key={k.kind} label={k.label} sx={{ minHeight: 48 }} />
          ))}
          <Tab label="Lead policy" sx={{ minHeight: 48 }} />
        </Tabs>
        {def ? (
          <PublicationPanel key={`${school}:${def.kind}`} school={school} def={def} />
        ) : (
          <LeadPolicyPanel key={school} school={school} />
        )}
      </Stack>
    </Box>
  );
}
