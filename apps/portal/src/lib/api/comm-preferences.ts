/**
 * features/feature-09 FR-012 (BP-COMMS-PREFERENCE-001). Channel and purpose
 * preference client. Route: backend/src/communication/comm-preference.controller.ts
 * (GET and POST /communication/preferences). Every call goes through the NestJS
 * backend (backendApi); the backend decides ownership, capability and the
 * effective time. Nothing here decides who may change what.
 */

import { backendApi } from './backendApi';
import { idempotentPost } from './comm-safety';

/** Purposes the backend accepts (RECIPIENT_LINK_PURPOSES in the backend DTO). */
export const PREFERENCE_PURPOSES = [
  'guardian_messaging',
  'payer_notices',
  'pickup_coordination',
  'emergency_contact',
] as const;
export type PreferencePurpose = (typeof PREFERENCE_PURPOSES)[number];

/** Channels the backend accepts today (COMM_PREFERENCE_CHANNELS); only SMS. */
export const PREFERENCE_CHANNELS = ['sms'] as const;
export type PreferenceChannel = (typeof PREFERENCE_CHANNELS)[number];

export type PreferenceState = 'opted_in' | 'opted_out';

/**
 * Purposes this screen never offers as a switch. The backend does not yet
 * project the lawful basis per purpose, and the spec says an ordinary opt-out
 * must not define emergency policy, so these stay read-only (deny by default)
 * until the backend says which purposes rest on consent (open question s09).
 */
export const NOT_SWITCHABLE_PURPOSES: ReadonlySet<PreferencePurpose> = new Set([
  'emergency_contact',
  'payer_notices',
]);

export const PURPOSE_LABELS: Record<PreferencePurpose, string> = {
  guardian_messaging: 'Messages from the school',
  payer_notices: 'Fee and payment notices',
  pickup_coordination: 'Pickup arrangements',
  emergency_contact: 'Emergency alerts',
};

export const CHANNEL_LABELS: Record<PreferenceChannel, string> = {
  sms: 'Text message (SMS)',
};

export interface CommPreference {
  id: string;
  person_ref: string;
  purpose: string;
  channel: string;
  state: PreferenceState | string;
  /** ISO 8601 instant the backend fixed for this version. */
  effective_at: string;
  version: number;
}

export interface CommPreferenceList {
  items: CommPreference[];
}

export interface SetPreferenceInput {
  intent_id: string;
  person_ref: string;
  purpose: PreferencePurpose;
  channel: PreferenceChannel;
  state: PreferenceState;
}

/** GET /communication/preferences?person_ref= : latest version per purpose and channel. */
export async function fetchPreferences(personRef: string): Promise<CommPreferenceList> {
  const { data } = await backendApi.get<CommPreferenceList>('/communication/preferences', {
    params: { person_ref: personRef },
  });
  return { items: Array.isArray(data?.items) ? data.items : [] };
}

/**
 * POST /communication/preferences. Withdraw consent (opted_out) or re-subscribe
 * (opted_in). The effective time is left to the backend (now); the response
 * carries the instant it fixed. The intent id is also the Idempotency-Key.
 */
export function setPreference(input: SetPreferenceInput): Promise<CommPreference> {
  return idempotentPost<CommPreference>('/communication/preferences', { ...input });
}

export function preferenceKey(purpose: string, channel: string): string {
  return `${purpose}:${channel}`;
}

/** Plain statement of what a change suppresses or allows, from the backend's answer. */
export function suppressionStatement(pref: CommPreference): string {
  const purpose = PURPOSE_LABELS[pref.purpose as PreferencePurpose] ?? pref.purpose;
  const channel = CHANNEL_LABELS[pref.channel as PreferenceChannel] ?? pref.channel;
  const when = new Date(pref.effective_at).toLocaleString();
  if (pref.state === 'opted_out') {
    return `From ${when}, ${channel} for "${purpose}" will not be sent, including messages already queued. Messages held back are not sent later. Your earlier choices are kept as a record.`;
  }
  return `From ${when}, ${channel} for "${purpose}" can be sent again. Messages held back while you were switched off are not sent later. Your earlier choices are kept as a record.`;
}
