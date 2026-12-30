/**
 * J160 and J162: competency rule versions and outcome invalidations are each
 * submitted by one person and decided by a named approver. The server decides
 * who may do either.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Typography from '@mui/material/Typography';
import { useAuth } from '@/contexts/AuthContext';
import { InvalidationRequestForm } from './InvalidationRequestForm';
import { RequestList } from './RequestList';
import { RuleRequestForm } from './RuleRequestForm';

export default function RulePublicationPage() {
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  const [tab, setTab] = useState<'rules' | 'invalidations'>('rules');

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, display: 'grid', gap: 3, maxWidth: 900 }}>
      <Typography variant="h4" component="h1">Competency rules and invalidations</Typography>
      {!organizationId ? (
        <Typography role="alert">Choose a school first.</Typography>
      ) : (
        <>
          <Tabs value={tab} onChange={(_, value: 'rules' | 'invalidations') => setTab(value)}>
            <Tab value="rules" label="Rule versions" sx={{ minHeight: 48 }} />
            <Tab value="invalidations" label="Outcome invalidations" sx={{ minHeight: 48 }} />
          </Tabs>
          {tab === 'rules' ? (
            <>
              <RuleRequestForm organizationId={organizationId} />
              <Typography variant="h5" component="h2">Rule requests</Typography>
              <RequestList family="competency-rule-requests" organizationId={organizationId} />
            </>
          ) : (
            <>
              <InvalidationRequestForm organizationId={organizationId} />
              <Typography variant="h5" component="h2">Invalidation requests</Typography>
              <RequestList family="outcome-invalidation-requests" organizationId={organizationId} />
            </>
          )}
        </>
      )}
    </Box>
  );
}
