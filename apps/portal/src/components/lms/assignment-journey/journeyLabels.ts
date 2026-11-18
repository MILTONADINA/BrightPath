/**
 * Feature 64 status vocabulary for the staff portal. Every status is rendered as text plus
 * an icon (WCAG 2.2 AA: colour is never the only signal). Unknown wire values fall back to
 * a neutral "unknown" label instead of being guessed into a known state.
 */
export type JourneyTone = 'default' | 'info' | 'success' | 'warning' | 'error';
export type JourneyIconName = 'pending' | 'help' | 'check' | 'done' | 'error' | 'schedule' | 'draft' | 'history' | 'shield' | 'block';

export interface JourneyLabel { label: string; tone: JourneyTone; icon: JourneyIconName; description: string; }

const UNKNOWN: JourneyLabel = { label: 'Unknown', tone: 'default', icon: 'help', description: 'The server reported a state this page does not recognise.' };

export const DELIVERY_LABELS: Record<string, JourneyLabel> = {
  PENDING: { label: 'Pending', tone: 'info', icon: 'pending', description: 'Delivery has not been confirmed yet.' },
  PROVIDER_ACCEPTED: { label: 'Accepted by provider', tone: 'info', icon: 'check', description: 'The provider accepted the message; this is not proof it was read.' },
  DELIVERED: { label: 'Delivered', tone: 'success', icon: 'done', description: 'Delivery was confirmed. This does not mean the learner has read it.' },
  FAILED: { label: 'Failed', tone: 'error', icon: 'error', description: 'Delivery failed. The publication itself still stands.' },
  INDETERMINATE: { label: 'Could not confirm', tone: 'warning', icon: 'help', description: 'The delivery outcome is unknown. The publication itself still stands.' },
};

export const RESULT_LABELS: Record<string, JourneyLabel> = {
  DRAFT: { label: 'Draft', tone: 'default', icon: 'draft', description: 'Saved for staff only; learners cannot see it.' },
  RETURNED: { label: 'Returned', tone: 'info', icon: 'check', description: 'Returned to the learner.' },
  PUBLISHED: { label: 'Published', tone: 'success', icon: 'done', description: 'Published to the learner.' },
  SUPERSEDED: { label: 'Superseded', tone: 'default', icon: 'history', description: 'Replaced by a later version; kept as history.' },
};

export const LATENESS_LABELS: Record<string, JourneyLabel> = {
  ON_TIME: { label: 'On time', tone: 'success', icon: 'check', description: 'Received by the due time.' },
  LATE: { label: 'Late', tone: 'warning', icon: 'schedule', description: 'Received after the due time. No penalty is applied by this fact.' },
  WITHIN_EXTENSION: { label: 'Within extension', tone: 'info', icon: 'schedule', description: 'Received within an authorised extension.' },
  REVIEW_REQUIRED: { label: 'Needs review', tone: 'warning', icon: 'help', description: 'Lateness could not be decided automatically and needs a staff review.' },
};

export const FILE_LABELS: Record<string, JourneyLabel> = {
  RESERVED: { label: 'Uploading', tone: 'info', icon: 'pending', description: 'The file transfer has not been confirmed.' },
  QUARANTINED: { label: 'Scanning', tone: 'warning', icon: 'shield', description: 'The file is being checked and cannot be opened yet.' },
  USABLE: { label: 'Ready', tone: 'success', icon: 'done', description: 'The file passed checks.' },
  REJECTED: { label: 'Rejected', tone: 'error', icon: 'block', description: 'The file failed checks and was not attached.' },
};

export function labelFor(map: Record<string, JourneyLabel>, value: string | null | undefined): JourneyLabel {
  if (!value) return UNKNOWN;
  return map[value] ?? UNKNOWN;
}

/**
 * Formats an instant in the school's configured time zone with the zone name shown, so a
 * teacher never mistakes browser-local time for the authoritative school-local due time.
 */
export function formatSchoolLocal(iso: string | null | undefined, timeZone: string | undefined): string {
  if (!iso) return 'No due time set';
  const instant = new Date(iso);
  if (Number.isNaN(instant.getTime())) return 'Invalid date';
  // dateStyle/timeStyle cannot be combined with timeZoneName, so spell the fields out.
  const options: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'short',
  };
  try {
    return new Intl.DateTimeFormat(undefined, { ...options, timeZone: timeZone || 'UTC' }).format(instant);
  } catch {
    // An unrecognised zone id: show UTC explicitly rather than silent browser time.
    return new Intl.DateTimeFormat(undefined, { ...options, timeZone: 'UTC' }).format(instant);
  }
}
