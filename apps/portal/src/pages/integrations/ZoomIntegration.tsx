/**
 * Feature 72 FR-001 / FR-005: the former browser-side Zoom integration is
 * retired. The browser never calls a video provider (no provider HTTP fetch, no
 * provider access token in JavaScript, no join_url rendered as a reusable
 * link). No video provider is approved in this release (OWNER-PROVIDER-001),
 * so this shows a disabled, not-available state that points to the read-only
 * provider approval view.
 *
 * The legacy component at apps/portal/src/integrations/zoom/ZoomIntegration.tsx
 * should re-export this one (staged wiring; see .git/p5-stage/A/wiring.md).
 */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import VideocamOffIcon from '@mui/icons-material/VideocamOff';
import { Link as RouterLink } from 'react-router-dom';

/** Portal path of the provider approval view (route staged for the integrator). */
export const VIDEO_PROVIDER_PROFILE_PATH = '/admin/integrations/video';

export function ZoomIntegration() {
  return (
    <Paper variant="outlined" sx={{ p: 3 }} data-testid="zoom-integration-disabled">
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 2 }}>
        <VideocamOffIcon aria-hidden="true" sx={{ color: 'text.secondary' }} />
        <Typography component="h2" sx={{ fontSize: '1.25rem', fontWeight: 600 }}>
          Video meetings
        </Typography>
      </Box>
      <Alert severity="info" sx={{ mb: 2 }}>
        Video meetings are not available. No video provider is approved for this release, and
        meeting links are never created or shared from this page.
      </Alert>
      <Button
        component={RouterLink}
        to={VIDEO_PROVIDER_PROFILE_PATH}
        variant="outlined"
        sx={{ minHeight: 48 }}
      >
        View provider approval status
      </Button>
    </Paper>
  );
}

export default ZoomIntegration;
