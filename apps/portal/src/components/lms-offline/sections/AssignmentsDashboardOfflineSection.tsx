/**
 * Feature 69 states for the Assignments Dashboard.
 *
 * Release 1 shows only the disabled, later-profile downloads placeholder
 * (US-69.1, FR-001; LB-18): it offers no action and makes no request.
 *
 * The dashboard list (GET /assignments) carries no quiz id and no course
 * material id, and the assignment-type vocabulary defines no quiz value, so
 * no per-assignment quiz, media or print state is mounted here (deny by
 * default rather than guess an id). When a server field supplies one, pass
 * it to `AssignmentOfflineSection` for a single selected assignment, never
 * per table row.
 */
import Box from '@mui/material/Box';
import { OfflineDownloadsPlaceholder } from '../OfflineDownloadsPlaceholder';

export function AssignmentsDashboardOfflineSection() {
  return (
    <Box
      data-testid="assignments-dashboard-offline-section"
      sx={{
        border: 1,
        borderColor: 'divider',
        borderRadius: 1,
        p: 2,
        minWidth: 0,
        overflowWrap: 'anywhere',
      }}
    >
      <OfflineDownloadsPlaceholder />
    </Box>
  );
}

export default AssignmentsDashboardOfflineSection;
