import { Alert, AlertTitle, Box, Typography } from '@mui/material';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import { SECURITY_MANUAL_PROCEDURE_COPY, containsSecurityCompletionClaim } from './SecurityManualProcedurePanel.helpers';

/**
 * Feature 33 (FR-008, FR-009): the manual-procedure panel. Shown whenever the
 * portal cannot confirm physical state (offline, or a backend dependency is
 * unavailable). It never reports evacuation, headcount, access control or a
 * round as complete; it always states that BrightPath replaces no physical
 * entry, evacuation or emergency procedure.
 *
 * The strings mirror SECURITY_OPS_COPY in
 * backend/src/common/graph-security-operations-policy-helper.ts.
 */

export interface SecurityManualProcedurePanelProps {
  connectivity: boolean;
  backendReachable: boolean;
  /** The school's approved procedure text, when the school has supplied one. */
  approvedProcedure?: string | null;
}

export function SecurityManualProcedurePanel({
  connectivity,
  backendReachable,
  approvedProcedure,
}: SecurityManualProcedurePanelProps) {
  const outage = !connectivity || !backendReachable;
  const procedure =
    approvedProcedure && !containsSecurityCompletionClaim(approvedProcedure)
      ? approvedProcedure
      : null;
  return (
    <Box component="section" aria-label="Security operations notice" sx={{ my: 2 }}>
      {outage && (
        <Alert
          severity="warning"
          icon={<InfoOutlinedIcon fontSize="inherit" />}
          role="alert"
          sx={{ mb: 2 }}
        >
          <AlertTitle>{SECURITY_MANUAL_PROCEDURE_COPY.title}</AlertTitle>
          <Typography component="p">
            {SECURITY_MANUAL_PROCEDURE_COPY.manualProcedure}
          </Typography>
          {procedure && (
            <Typography component="p" sx={{ mt: 1, whiteSpace: 'pre-line' }}>
              {procedure}
            </Typography>
          )}
        </Alert>
      )}
      <Typography variant="body2" color="text.secondary">
        {SECURITY_MANUAL_PROCEDURE_COPY.notAnEmergencyControl}
      </Typography>
    </Box>
  );
}

export default SecurityManualProcedurePanel;
