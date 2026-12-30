/**
 * Safeguarding (feature 24 Screen Requirements; FR-007, FR-016, O-24-5).
 * Separate per-domain views only: there is no combined learner or family
 * summary, no combined-risk call and no score anywhere. No safeguarding domain
 * is collected in release 1 (O-24-5) and the backend exposes no portal read
 * for this feature, so this screen renders only the denied and empty states
 * (deny by default) and makes no API call. Each domain has its own authority.
 */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { EmptyState, OfflineBanner } from './LocalePolicyScreenState';
import { useOnline } from './LocalePolicyScreenState.helpers';

/** BP-SPAN-0548 domains; each is a separate view with its own authority. */
const SAFEGUARDING_DOMAINS: ReadonlyArray<{ key: string; title: string }> = [
  { key: 'counselling', title: 'Counselling' },
  { key: 'conduct', title: 'Conduct' },
  { key: 'health', title: 'Health' },
  { key: 'transport-location', title: 'Transport and location' },
  { key: 'emergency', title: 'Emergency' },
];

export default function SafeguardingDomainsPage() {
  const online = useOnline();
  return (
    <Box component="main" aria-labelledby="safeguarding-title" sx={{ p: { xs: 2, md: 3 } }}>
      <Typography id="safeguarding-title" variant="h4" component="h1" gutterBottom>
        Safeguarding
      </Typography>
      <OfflineBanner online={online} />
      <Alert severity="warning" role="alert" sx={{ mb: 2 }}>
        You do not have access to safeguarding information on this page. Each area below has its own
        authority, and access to one area never opens another.
      </Alert>
      <Typography sx={{ mb: 2 }}>
        Areas are kept apart. Nothing on this page combines them into one summary about a learner or a
        family.
      </Typography>
      {SAFEGUARDING_DOMAINS.map((domain) => (
        <Box
          key={domain.key}
          component="section"
          aria-labelledby={`safeguarding-${domain.key}`}
          sx={{ mt: 2, p: 2, border: 1, borderColor: 'divider', borderRadius: 1 }}
        >
          <Typography id={`safeguarding-${domain.key}`} component="h2" variant="h6">
            {domain.title}
          </Typography>
          <EmptyState>
            Nothing is recorded here. This area is not collected yet and needs its own approved authority.
          </EmptyState>
        </Box>
      ))}
    </Box>
  );
}
