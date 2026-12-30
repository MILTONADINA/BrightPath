/** J169 (feature 31 FR-051): report-card delivery policy and observations. */
import { Alert, Box, Stack, Typography } from '@mui/material';
import { isSecurityOpsReleaseUnavailable } from '@/pages/support/security-ops/security-ops-shared';
import { DELIVERY_BASE, useDeliveryList, type DeliveryPolicy } from './delivery-api';
import { RELEASE_UNAVAILABLE } from './DeliveryParts';
import { DeliveryObservationSection } from './DeliveryObservationSection';
import { DeliveryPolicySection } from './DeliveryPolicySection';

export default function ReportCardDeliveries() {
  const drafts = useDeliveryList<DeliveryPolicy>(`${DELIVERY_BASE}/policy-drafts`);
  return (
    <Box component="main" sx={{ maxWidth: 'lg', mx: 'auto', p: { xs: 2, md: 3 } }}>
      <Typography component="h1" variant="h4" sx={{ fontWeight: 700, mb: 2 }}>
        Report card delivery
      </Typography>
      {isSecurityOpsReleaseUnavailable(drafts.error) ? (
        <Alert severity="info">{RELEASE_UNAVAILABLE}</Alert>
      ) : (
        <Stack spacing={3}>
          <DeliveryPolicySection />
          <DeliveryObservationSection />
        </Stack>
      )}
    </Box>
  );
}
