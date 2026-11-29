import { useEffect, useState } from 'react';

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
