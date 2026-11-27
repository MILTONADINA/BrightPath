import { Alert, AlertTitle, Box, Typography } from '@mui/material';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';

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
export const SECURITY_MANUAL_PROCEDURE_COPY = {
  title: 'Follow the manual procedure',
  manualProcedure:
    "The app cannot confirm this. Follow your school's manual procedure.",
  notAnEmergencyControl:
    "BrightPath records what staff did. It does not open doors, control access, run an evacuation or replace your school's physical entry, evacuation and emergency procedures.",
} as const;

const COMPLETION_CLAIM =
  /\ball[\s-]+clear\b|\b(?:evacuation|headcount|head count|roll call|lockdown|access control|patrol|round)s?\s+(?:is\s+|are\s+|was\s+)?(?:complete|completed|done|finished|secured?)\b|\beveryone\s+(?:is\s+)?(?:accounted|safe|out)\b|\bsite\s+(?:is\s+)?safe\b|\b(?:visitor\s+)?cleared\b/i;

/** Copy gate: true when text claims physical completion or safety. */
export function containsSecurityCompletionClaim(text: string): boolean {
  return COMPLETION_CLAIM.test(text);
}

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
