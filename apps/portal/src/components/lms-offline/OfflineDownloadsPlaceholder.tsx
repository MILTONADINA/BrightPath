/**
 * Preload/downloads placeholder (feature 69, US-69.1, FR-001; LB-18).
 *
 * The later-profile downloads list (size, expiry, ready/expired/locked/failed,
 * storage-full and repair states) is NOT built: no profile admits preload and
 * release 1 stores nothing on the device. This placeholder only states that,
 * offers no action and makes no request. Navigation must not link to it until
 * the server reports the preload capability (UX Content, IA).
 */
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { LMS_OFFLINE_COPY } from './lms-offline-copy';

export function OfflineDownloadsPlaceholder() {
  return (
    <Box
      component="section"
      aria-labelledby="lms-offline-downloads-heading"
      aria-disabled="true"
      data-testid="offline-downloads-placeholder"
      sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}
    >
      <Typography id="lms-offline-downloads-heading" component="h2" variant="h6">
        {LMS_OFFLINE_COPY.downloadsTitle}
      </Typography>
      <Typography variant="body1" color="text.secondary">
        {LMS_OFFLINE_COPY.downloadsNotAvailable}
      </Typography>
    </Box>
  );
}

export default OfflineDownloadsPlaceholder;
