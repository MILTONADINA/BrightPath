/** Header and keyboard-reachable links between the screens of one application. */
import { Link as RouterLink } from 'react-router-dom';
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { OnlineOnlyNotice } from './AdmissionsStatus';

export const ADMISSIONS_PATHS = {
  queue: '/admissions/applications',
  leads: '/admissions/leads',
  review: (id: string) => `/admissions/applications/${encodeURIComponent(id)}/review`,
  offers: (id: string) => `/admissions/applications/${encodeURIComponent(id)}/offers`,
  changes: (id: string) => `/admissions/applications/${encodeURIComponent(id)}/changes`,
};

const LINK_SX = { minHeight: 48, display: 'inline-flex', alignItems: 'center', px: 1 } as const;

export function ApplicationNav({ applicationId, title }: { applicationId: string; title: string }) {
  return (
    <Box component="header" sx={{ mb: 2 }}>
      <Typography variant="h4" component="h1" sx={{ overflowWrap: 'anywhere' }}>{title}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
        Application {applicationId}
      </Typography>
      <Stack component="nav" aria-label="Application screens" direction="row" flexWrap="wrap" sx={{ my: 1 }}>
        <Link component={RouterLink} to={ADMISSIONS_PATHS.queue} sx={LINK_SX}>Applications queue</Link>
        <Link component={RouterLink} to={ADMISSIONS_PATHS.review(applicationId)} sx={LINK_SX}>Review and decision</Link>
        <Link component={RouterLink} to={ADMISSIONS_PATHS.offers(applicationId)} sx={LINK_SX}>Capacity and offers</Link>
        <Link component={RouterLink} to={ADMISSIONS_PATHS.changes(applicationId)} sx={LINK_SX}>
          Correction, withdrawal and appeal
        </Link>
      </Stack>
      <OnlineOnlyNotice />
    </Box>
  );
}
