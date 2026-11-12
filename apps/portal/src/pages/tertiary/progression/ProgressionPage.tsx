/**
 * Feature 84 Progression staff screen (FR-008, FR-009, FR-017, US-84.7,
 * US-84.8): standing decisions with rule version, evidence summary, support
 * interval and appeal window; a deferral panel with minimal ordinary state and
 * the protected reason behind its own permission and explicit action.
 *
 * Data comes only from the NestJS backend. The school leaf is the caller's
 * own organization; the backend re-checks scope and capability on every read.
 * Unlike the legacy AcademicStanding page, nothing here maps a GPA to a band.
 */
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { useAuth } from '@/contexts/AuthContext';
import { DeferralPanel } from './DeferralPanel';
import { DeniedState } from './ProgressionStates';
import { StandingDecisionTable } from './StandingDecisionTable';

export default function ProgressionPage() {
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();

  return (
    <Box component="main" sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box>
        <Typography variant="h4" component="h1">
          Progression
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Recorded standing, probation, discontinuation and deferral decisions. A grade average
          alone never creates a decision; each one names its approved rule and evidence.
        </Typography>
      </Box>
      {organizationId ? (
        <>
          <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 } }}>
            <StandingDecisionTable organizationId={organizationId} />
          </Paper>
          <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 } }}>
            <DeferralPanel organizationId={organizationId} />
          </Paper>
        </>
      ) : (
        <DeniedState message="Your account is not linked to a school, so progression records cannot be shown." />
      )}
    </Box>
  );
}
