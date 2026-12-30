/**
 * US-07.5 notices: the app never replaces the emergency procedure, an alert
 * verifies nothing, and manual care stays usable during an outage. These render
 * from static text only, so they appear even when the service is unreachable.
 */
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import CloudOffIcon from '@mui/icons-material/CloudOff';
import ReportProblemOutlinedIcon from '@mui/icons-material/ReportProblemOutlined';
import { EMERGENCY_MESSAGES } from './EmergencyNotices.helpers';

export const MANUAL_PROCEDURE_ANCHOR = 'manual-emergency-procedure';

/** Always-visible reminder: the app is supplemental to the emergency procedure. */
export function EmergencyReminder() {
  return (
    <Alert
      severity="warning"
      icon={<ReportProblemOutlinedIcon />}
      data-testid="emergency-reminder"
      sx={{ marginBlockEnd: 2 }}
    >
      <Typography component="p" sx={{ fontWeight: 600 }}>
        {EMERGENCY_MESSAGES.reminder}
      </Typography>
      <Typography component="p">{EMERGENCY_MESSAGES.alertVerifiesNothing}</Typography>
    </Alert>
  );
}

/** Outage banner with a link to the in-page manual procedure (no network needed). */
export function OutageBanner() {
  return (
    <Alert
      severity="error"
      icon={<CloudOffIcon />}
      role="alert"
      data-testid="outage-banner"
      sx={{ marginBlockEnd: 2 }}
    >
      <AlertTitle>{EMERGENCY_MESSAGES.outageTitle}</AlertTitle>
      {EMERGENCY_MESSAGES.outageBody}{' '}
      <Link href={`#${MANUAL_PROCEDURE_ANCHOR}`} underline="always">
        {EMERGENCY_MESSAGES.outageLink}
      </Link>
    </Alert>
  );
}

/** Static manual-procedure section; the outage banner links here. */
export function ManualProcedure() {
  return (
    <Box
      component="section"
      id={MANUAL_PROCEDURE_ANCHOR}
      aria-labelledby={`${MANUAL_PROCEDURE_ANCHOR}-title`}
      tabIndex={-1}
      sx={{ marginBlockStart: 4, paddingInline: 2, paddingBlock: 2, border: 1, borderColor: 'divider', borderRadius: 1 }}
    >
      <Typography id={`${MANUAL_PROCEDURE_ANCHOR}-title`} variant="h6" component="h2">
        {EMERGENCY_MESSAGES.manualTitle}
      </Typography>
      <Typography component="p">{EMERGENCY_MESSAGES.manualBody}</Typography>
    </Box>
  );
}
