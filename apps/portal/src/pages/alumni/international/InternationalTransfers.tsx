/**
 * International money — feature 49, FR-008 / FR-009 / US-49.4.
 *
 * Wire settlement is independently disabled (server: WIRE_SETTLEMENT_ENABLED
 * = false, no environment switch). This screen therefore shows the disabled
 * state "International transfers are not available", lists the missing
 * prerequisites for administrators, and offers NO initiate control while any
 * prerequisite is missing — which today is always. Chapter settings or
 * abroad-location consent are never presented as transfer authority.
 *
 * Reconciliation of a possible prior attempt stays available (read only).
 */
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { InternationalStatePanel } from './InternationalStatePanel';
import { useAlumniOrganizationId, useIsAlumniAdministrator } from './international-scope';
import { WIRE_PREREQUISITES } from './international-labels';
import { WireReconciliationLookup } from './WireReconciliationLookup';

/**
 * No server read proves any prerequisite present, and settlement itself is
 * disabled by the release profile, so every prerequisite counts as missing.
 * No initiate control is rendered while this list is non-empty; enabling
 * one needs a server prerequisite read first (open question in notes).
 */
const MISSING_PREREQUISITES = WIRE_PREREQUISITES;

function MissingPrerequisites() {
  return (
    <Box component="section" aria-labelledby="prerequisites-heading" data-testid="wire-prerequisites">
      <Typography id="prerequisites-heading" variant="h6" component="h2" gutterBottom>
        Missing prerequisites
      </Typography>
      <List dense>
        {MISSING_PREREQUISITES.map((p) => (
          <ListItem key={p.code} disableGutters>
            <ListItemText primary={p.label} secondary="Missing" />
          </ListItem>
        ))}
      </List>
      <Typography variant="body2" color="text.secondary">
        International chapters and abroad-location consent do not give authority for a transfer.
      </Typography>
    </Box>
  );
}

export default function InternationalTransfers() {
  const organizationId = useAlumniOrganizationId();
  const isAdministrator = useIsAlumniAdministrator();
  const isOnline = useOnlineStatus();

  return (
    <Box component="main" sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Typography variant="h4" component="h1">International transfers</Typography>
      <Alert severity="info" role="status" data-testid="wire-disabled">
        <AlertTitle>International transfers are not available</AlertTitle>
        No transfer can be started. Wire settlement stays disabled until every prerequisite is
        approved in the release profile.
      </Alert>
      {isAdministrator ? (
        <MissingPrerequisites />
      ) : (
        <Typography color="text.secondary">
          An administrator can see which prerequisites are missing.
        </Typography>
      )}
      {/* No initiate control: MISSING_PREREQUISITES is never empty today (FR-008). */}
      {!isOnline && !organizationId ? (
        <InternationalStatePanel state="offline" subject="wire attempts" />
      ) : organizationId ? (
        <WireReconciliationLookup organizationId={organizationId} isOnline={isOnline} />
      ) : (
        <InternationalStatePanel state="denied" subject="wire attempts" />
      )}
    </Box>
  );
}
