import { useState } from 'react';
import { Alert, Box, Tab, Tabs, Typography } from '@mui/material';
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { useAuth } from '@/contexts/AuthContext';
import { PlacementRecordTab } from './PlacementRecordTab';
import { QualificationTab } from './QualificationTab';

/** J085 and J161: request and review. Draft buttons follow the server's capability answer. */
export default function TvetGovernedPage() {
  const organizationId = useAuth().getCurrentOrganizationId();
  const projection = useCapabilityProjection();
  const admitted = (id: string) => projection.status === 'ready' && projection.admitted.has(id);
  const [tab, setTab] = useState(0);
  return (
    <Box sx={{ p: 2 }}>
      <Typography variant="h5" component="h1" sx={{ mb: 1 }}>Placement records and assessors</Typography>
      {!organizationId ? <Alert severity="info">Select a school to continue.</Alert> : (
        <>
          <Tabs value={tab} onChange={(_, next: number) => setTab(next)} sx={{ mb: 2 }}>
            <Tab label="Placement records" />
            <Tab label="Assessor qualifications" />
          </Tabs>
          {tab === 0 ? (
            <PlacementRecordTab organizationId={organizationId} mayDraft={admitted('tvet.placement_record_request.create')} />
          ) : (
            <QualificationTab organizationId={organizationId} mayDraft={admitted('tvet.assessor_qualification_request.create')} />
          )}
        </>
      )}
    </Box>
  );
}
