/**
 * FR-023.c: a holder of a release evidence duty without the key capability sees
 * the evidence alone. The projection answers for either duty; the backend is
 * the authority for each call.
 */
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { EvidenceWorkbench } from './EvidenceWorkbench';
import { ReleaseEvidencePanel } from './ReleaseEvidencePanel';
import { DeniedPage, OfflineBanner, PanelSkeleton } from './SecurityPostureParts';

export function EvidenceOnlyPosture({ online }: { online: boolean }) {
  const projection = useCapabilityProjection();
  if (projection.status === 'loading') return <PanelSkeleton label="Loading your access" />;
  if (projection.status !== 'ready' || !projection.admitted.has('security.release_evidence.read'))
    return <DeniedPage />;
  return (
    <Box sx={{ p: { xs: 1.5, sm: 3 }, maxWidth: 1200, mx: 'auto' }}>
      <Stack spacing={3}>
        <Typography component="h1" variant="h4" sx={{ fontWeight: 700, fontSize: { xs: '1.5rem', sm: '2rem' } }}>
          Release evidence
        </Typography>
        {!online && <OfflineBanner />}
        <ReleaseEvidencePanel />
        <EvidenceWorkbench online={online} />
      </Stack>
    </Box>
  );
}
