/**
 * Feature 80 (BPB-SECURITY-KEYS-SUPPLY-CHAIN): Platform security posture,
 * operator view (Screen Requirements, "Platform security posture").
 *
 * Key versions by purpose with last rotation and days to next rotation;
 * two-person rotation request and approval (online-only); secret inventory;
 * latest scan, provenance, SBOM, header and deployment evidence with the
 * artifact digest. States: loading skeleton, empty-as-failure, error alert
 * with correlation id, denied page, offline banner.
 *
 * Client navigation is presentation only: the backend capability check
 * (deny by default, OWNER-GRANT-001) is the authority for every read and write.
 * The portal stores no key or secret and caches nothing for offline use.
 */
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { fetchKeyVersions, isDenied } from './security-posture-api';
import { COPY } from './security-posture-model';
import { EvidenceOnlyPosture } from './EvidenceOnlyPosture';
import { EvidenceWorkbench } from './EvidenceWorkbench';
import { KeyRotationPanel } from './KeyRotationPanel';
import { KeyVersionsPanel } from './KeyVersionsPanel';
import { ReleaseEvidencePanel } from './ReleaseEvidencePanel';
import { SecretInventoryPanel } from './SecretInventoryPanel';
import { OfflineBanner, PanelSkeleton, PostureErrorAlert } from './SecurityPostureParts';

const KEY_VERSIONS_QUERY_KEY = ['security-posture', 'key-versions'] as const;

export default function PlatformSecurityPosture() {
  const online = useOnlineStatus();
  const queryClient = useQueryClient();
  const keys = useQuery({
    queryKey: KEY_VERSIONS_QUERY_KEY,
    queryFn: fetchKeyVersions,
    // Operator key routes allow 5 requests per 60 s: no automatic retries or focus refetches.
    retry: false,
    refetchOnWindowFocus: false,
  });

  if (keys.isError && isDenied(keys.error)) return <EvidenceOnlyPosture online={online} />;

  const refreshKeys = () => void queryClient.invalidateQueries({ queryKey: KEY_VERSIONS_QUERY_KEY });

  let keysBody;
  if (keys.isPending) keysBody = <PanelSkeleton label={COPY.loadingKeys} rows={4} />;
  else if (keys.isError) keysBody = <PostureErrorAlert error={keys.error} onRetry={() => void keys.refetch()} />;
  else keysBody = <KeyVersionsPanel page={keys.data} />;

  return (
    <Box sx={{ p: { xs: 1.5, sm: 3 }, maxWidth: 1200, mx: 'auto' }}>
      <Stack spacing={3}>
        <Box>
          <Typography component="h1" variant="h4" sx={{ fontWeight: 700, fontSize: { xs: '1.5rem', sm: '2rem' } }}>
            {COPY.title}
          </Typography>
          <Typography sx={{ color: 'text.secondary' }}>{COPY.subtitle}</Typography>
        </Box>
        {!online && <OfflineBanner />}
        {keysBody}
        <KeyRotationPanel online={online} onSettled={refreshKeys} />
        <SecretInventoryPanel rows={null} />
        <ReleaseEvidencePanel />
        {/* After the keys answer: a denial swaps the page, which must not drop a half-filled form. */}
        {!keys.isPending && <EvidenceWorkbench online={online} />}
      </Stack>
    </Box>
  );
}
