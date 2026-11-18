/**
 * Neutral page for a route whose backend operations are not admitted in the
 * active release (feature-16 FR-001). It names no feature, shows no prototype
 * data and offers no link into the contained screen, so the route is neither
 * advertised nor usable until it is admitted.
 */
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router-dom';

export default function FeatureNotAvailablePage() {
  return (
    <Box component="main" data-testid="feature-not-available" sx={{ maxWidth: 640, mx: 'auto', p: { xs: 2, md: 4 }, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography component="h1" variant="h4">
        Not available
      </Typography>
      <Typography>This page is not available in your school&apos;s current setup.</Typography>
      <Typography>
        <RouterLink to="/">Go to your home page</RouterLink>
      </Typography>
    </Box>
  );
}
