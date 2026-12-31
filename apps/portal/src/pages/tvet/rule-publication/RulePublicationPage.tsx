/**
 * J160 and J162: competency rule versions and outcome invalidations are each
 * submitted by one person and decided by a named approver. The server decides
 * who may do either.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Typography from '@mui/material/Typography';
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { useAuth } from '@/contexts/AuthContext';
import { InvalidationRequestForm } from './InvalidationRequestForm';
import { RequestList } from './RequestList';
import { RuleRequestForm } from './RuleRequestForm';

const RULE_DUTY = 'BP-TVET-RULE-PUBLICATION-001:APPROVE';
const INVALIDATION_DUTY = 'BP-TVET-EVIDENCE-INVALIDATION-001:APPROVE';
type Section = 'rules' | 'invalidations';

export default function RulePublicationPage() {
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  const projection = useCapabilityProjection();
  const [chosen, setChosen] = useState<Section>('rules');
  const sections: Section[] = [];
  if (projection.status === 'ready') {
    if (projection.admitted.has(RULE_DUTY)) sections.push('rules');
    if (projection.admitted.has(INVALIDATION_DUTY)) sections.push('invalidations');
  }
  const tab = sections.includes(chosen) ? chosen : sections[0];

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, display: 'grid', gap: 3, maxWidth: 900 }}>
      <Typography variant="h4" component="h1">Competency rules and invalidations</Typography>
      {!organizationId ? (
        <Typography role="alert">Choose a school first.</Typography>
      ) : projection.status === 'loading' ? (
        <Typography role="status">Loading</Typography>
      ) : projection.status === 'unavailable' ? (
        <Alert severity="error" role="alert">Could not load. Try again.</Alert>
      ) : !tab ? (
        <Alert severity="info">Your school has not named you for competency rules or invalidations.</Alert>
      ) : (
        <>
          <Tabs value={tab} onChange={(_, value: Section) => setChosen(value)}>
            {sections.includes('rules') && <Tab value="rules" label="Rule versions" sx={{ minHeight: 48 }} />}
            {sections.includes('invalidations') && (
              <Tab value="invalidations" label="Outcome invalidations" sx={{ minHeight: 48 }} />
            )}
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
