import { useState } from 'react';
import { Box, Tab, Tabs, Typography } from '@mui/material';
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { projectionAdmits } from '@/pages/admin/role-grants/grant-access';
import { CostOwnerTab } from './CostOwnerTab';
import { DisclosureTab } from './DisclosureTab';
import { QuietHoursTab } from './QuietHoursTab';

/** J137, J173 and J174. The J137 and J174 draft buttons follow the server's capability answer; the server decides every act. */
export default function AlumniPoliciesPage() {
  const projection = useCapabilityProjection();
  const mayDraft = projectionAdmits(projection, 'alumni.directory_disclosure.propose');
  const mayRequest = projectionAdmits(projection, 'alumni.cost_owner.request');
  const [tab, setTab] = useState(0);
  return (
    <Box sx={{ p: 2 }}>
      <Typography variant="h5" component="h1" sx={{ mb: 1 }}>Alumni policies</Typography>
      <Tabs value={tab} onChange={(_, next: number) => setTab(next)} sx={{ mb: 2 }}>
        <Tab label="Directory disclosure" />
        <Tab label="Cost owner" />
        <Tab label="Quiet hours" />
      </Tabs>
      {tab === 0 && <DisclosureTab mayDraft={mayDraft} />}
      {tab === 1 && <CostOwnerTab mayRequest={mayRequest} />}
      {tab === 2 && <QuietHoursTab />}
    </Box>
  );
}
