import { useQuery } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import Divider from '@mui/material/Divider';
import { getOwnConsent } from '@/lib/api/alumni-self';
import { FailureAlert } from '../FailureAlert';
import { FeedbackConsent } from './FeedbackConsent';
import { FieldVisibility } from './FieldVisibility';
import { PurposeGrants } from './PurposeGrants';

/** J176, J181, J182: the graduate's own consent. Staff see a refusal here. */
export default function MyConsentPanel() {
  const profile = useQuery({
    queryKey: ['alumni', 'own-consent'],
    queryFn: getOwnConsent,
    retry: false,
  });
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {profile.isLoading && <CircularProgress aria-label="Loading your consent" />}
      {profile.error && <FailureAlert error={profile.error} onRetry={() => void profile.refetch()} />}
      {profile.data && !profile.error && (
        <>
          <PurposeGrants grants={profile.data.grants} onChanged={() => void profile.refetch()} />
          <Divider />
          <FieldVisibility />
        </>
      )}
      <Divider />
      <FeedbackConsent />
    </Box>
  );
}
