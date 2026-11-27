/**
 * US-07.5 notices: the app never replaces the emergency procedure, an alert
 * verifies nothing, and manual care stays usable during an outage. These render
 * from static text only, so they appear even when the service is unreachable.
 */
import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import CloudOffIcon from '@mui/icons-material/CloudOff';
import ReportProblemOutlinedIcon from '@mui/icons-material/ReportProblemOutlined';

export const MANUAL_PROCEDURE_ANCHOR = 'manual-emergency-procedure';

/** Emergency message catalogue, keyed by id (English, draft profile). */
export const EMERGENCY_MESSAGES = {
  title: 'Emergency action',
  reminder:
    "This app does not replace your emergency procedure. Follow your school's emergency plan first.",
  alertVerifiesNothing:
    'Recording an action here does not confirm the learner is safe and does not authorize any diagnosis or treatment.',
  outageTitle: 'BrightPath may be unavailable',
  outageBody:
    "Don't wait for the app. Follow your manual emergency procedure now; care does not depend on BrightPath.",
  outageLink: 'Open the manual procedure',
  manualTitle: 'Manual procedure',
  manualBody:
    "Your school's written emergency plan is the authority in an emergency. It works without this app. When the service is back, you can record what was done here.",
  learnerLabel: 'Learner reference',
  learnerHelp: 'The learner this action concerns.',
  learnerInvalid: 'Enter a valid learner reference.',
  reasonLabel: 'Reason (required)',
  reasonHelp: 'Why you acted. Do not include a diagnosis or treatment details.',
  scopeLabel: 'Minimum disclosure',
  scopeHelp: 'Who may see this record. Choose the smallest audience that is enough.',
  scopeUnavailable:
    'No disclosure scopes are set up for this school yet, so this action cannot be recorded. Follow your manual procedure.',
  submit: 'Record break-glass action',
  recordedTitle: 'Action recorded',
  recordedBody:
    'It is waiting for review. This record does not confirm the learner is safe.',
  replayed: 'This action was already recorded; no second record was made.',
  reviewRequired: 'Waiting for review',
  notifyPending: 'Notification not confirmed',
  notifySent: 'Notification handed off, not confirmed as received',
  notifyRefused: 'Notification refused',
  windowDenied:
    "You don't have a current emergency or break-glass window. Follow your manual procedure and contact your clinical lead.",
  recordAnother: 'Record another action',
} as const;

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

/** Tracks the browser connectivity signal (an outage hint, never proof of service health). */
export function useBrowserOffline(): boolean {
  const [offline, setOffline] = useState<boolean>(
    typeof navigator !== 'undefined' && navigator.onLine === false,
  );
  useEffect(() => {
    const goOffline = () => setOffline(true);
    const goOnline = () => setOffline(false);
    window.addEventListener('offline', goOffline);
    window.addEventListener('online', goOnline);
    return () => {
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('online', goOnline);
    };
  }, []);
  return offline;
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
