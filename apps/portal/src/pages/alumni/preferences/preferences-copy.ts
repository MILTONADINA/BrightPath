/**
 * Plain-language copy and code-to-outcome maps for the Communication
 * preferences screen (feature 47: FR-006, FR-007, US-47.3, US-47.4).
 * Errors are discriminated by `code`, never by HTTP status (features/README.md
 * cross-spec convention 4). The word for the separate authority is always
 * "emergency"; no copy here offers to mark ordinary messages as special.
 */

import type {
  AlumniCommunicationChannel,
  AlumniCommunicationPurpose,
  AlumniFrequencyPeriod,
} from '@/lib/api/alumni-consents';

export type PrefTone = 'info' | 'success' | 'warning' | 'error';

export interface PrefMessage {
  tone: PrefTone;
  text: string;
}

export const PURPOSE_LABELS: Record<AlumniCommunicationPurpose, string> = {
  NEWSLETTER: 'Newsletter',
  EVENT_REMINDER: 'Event reminders',
  EMERGENCY: 'Emergency notices',
  FUNDRAISING: 'Fundraising',
};

export const PURPOSE_DESCRIPTIONS: Record<AlumniCommunicationPurpose, string> = {
  NEWSLETTER: 'School news, events and achievements approved by the school.',
  EVENT_REMINDER: 'Reminders about alumni events. This choice covers reminders only.',
  EMERGENCY:
    'Emergency notices come only from staff who hold a separate emergency authority, and each one is recorded. Choosing reminders or any other kind of message never signs you up for these, and no other message can be turned into one.',
  FUNDRAISING: 'Requests to support the school. Separate from reminders and the newsletter.',
};

export const CHANNEL_LABELS: Record<AlumniCommunicationChannel, string> = {
  EMAIL: 'Email',
  SMS: 'SMS',
  WHATSAPP: 'WhatsApp',
};

export const PERIOD_LABELS: Record<AlumniFrequencyPeriod, string> = {
  WEEK: 'week',
  MONTH: 'month',
  QUARTER: 'quarter',
};

export const PANEL_INTRO =
  'Each kind of message has its own choice. Saying yes to one never says yes to another.';

export const SEPARATE_NOTE = 'This choice applies to this kind of message only.';

export const PAID_CHANNEL_NOTE =
  'SMS and WhatsApp cost money to send. The school must approve that cost separately before any message goes out.';

/** No read route exists for current consents (open question). */
export const STATE_NOT_KNOWN = 'Current choice: not known. Saving a choice here replaces it.';

/** No read route exists for the quiet-hours policy (open question). */
export const QUIET_HOURS_TEXT =
  'Quiet hours: set by the school, shown when available. Messages are held during quiet hours in the school’s time zone.';

export const EMERGENCY_QUIET_HOURS_NOTE =
  'Quiet hours do not hold back an authorised emergency notice.';

export const CHOOSE_BEFORE_SAVE = 'Choose a channel and how often before saving.';

export function grantedText(
  purpose: AlumniCommunicationPurpose,
  channel: AlumniCommunicationChannel,
  max: number,
  period: AlumniFrequencyPeriod,
): string {
  const times = max === 1 ? 'once' : `${max} times`;
  return `We will only send this kind of message: ${PURPOSE_LABELS[purpose]}, by ${CHANNEL_LABELS[channel]}, at most ${times} a ${PERIOD_LABELS[period]}.`;
}

export function withdrawnText(queued: number | null): string {
  const base = 'Stopped. Messages already waiting will not be sent.';
  if (queued === null || queued <= 0) return base;
  return `${base} ${queued === 1 ? '1 waiting message' : `${queued} waiting messages`} will be dropped.`;
}

export function withdrawDialogText(
  purpose: AlumniCommunicationPurpose,
  channel: AlumniCommunicationChannel,
): string {
  return `Stop ${PURPOSE_LABELS[purpose]} by ${CHANNEL_LABELS[channel]}? Messages of this kind already waiting to be sent by ${CHANNEL_LABELS[channel]} will be dropped and not sent.`;
}

export const WITHDRAW_KEEPS_HISTORY =
  'Your event registrations and alumni record are kept. Other kinds of message are not changed.';

export const NOTHING_TO_WITHDRAW: PrefMessage = {
  tone: 'info',
  text: 'There was nothing active to stop for this kind of message on this channel.',
};

export const OFFLINE_NOTICE: PrefMessage = {
  tone: 'warning',
  text: 'You are offline. Preferences need a connection; nothing is saved on this device.',
};

export const INDETERMINATE_NOTICE: PrefMessage = {
  tone: 'warning',
  text: 'We could not confirm whether your choice was saved. Try again: the same choice is never applied twice.',
};

export const UNKNOWN_NOTICE: PrefMessage = { tone: 'error', text: 'Something went wrong. Try again.' };

export const ABSENT_TEXT = 'Communication preferences are not available.';

export const NO_RELATIONSHIP_TEXT =
  'There is no alumni record for you at this school, so there are no preferences to set.';

/** Outcome kinds the panel and cards act on. */
export type PrefErrorKind =
  | 'absent'
  | 'no_relationship'
  | 'conflict'
  | 'nothing_to_withdraw'
  | 'offline'
  | 'indeterminate'
  | 'error';

export const CODE_MESSAGES: Record<string, PrefMessage> = {
  'ALUMNI.CONSENT.FREQUENCY_REQUIRED': {
    tone: 'error',
    text: 'Choose how often you want this kind of message before saving.',
  },
  IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST: {
    tone: 'error',
    text: 'This choice changed after it was sent. Nothing was saved. Review it and save again.',
  },
  'ALUMNI.CAPABILITY.DENIED': { tone: 'error', text: 'You do not have permission to do this.' },
  'VALIDATION.FAILED': { tone: 'error', text: 'Some choices are not valid. Check them and try again.' },
  TOO_MANY_REQUESTS: { tone: 'warning', text: 'Too many changes. Wait a moment and try again.' },
  'AUTH.RATE_LIMITED': { tone: 'warning', text: 'Too many changes. Wait a moment and try again.' },
};

/** Codes that remove the whole panel's controls (denied = absent). */
export const ABSENT_CODES: readonly string[] = [
  'RELEASE.OPERATION.DISABLED',
  'RELEASE.AUTHORITY.UNAVAILABLE',
  'RELEASE_AUTHORITY_UNAVAILABLE',
];
