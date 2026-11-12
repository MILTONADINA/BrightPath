// Alumni purpose-consent API (feature 47: FR-005, FR-006, FR-007; US-47.3,
// US-47.4). Thin backendApi-only client over
// `PUT /alumni/me/communication-consents/{purpose}` in
// backend/src/alumni/alumni-communications.controller.ts, typed to
// AlumniCommunicationConsentDto (backend/src/alumni/dto/alumni-jobs-community.dto.ts).
//
// The route is `me`: tenant, school and alumnus come from the token
// server-side and are never sent. The global ValidationPipe runs with
// `forbidNonWhitelisted`, so the body carries ONLY intent_id, channel,
// granted, max_per_period and period (purpose travels in the path).
//
// OPEN QUESTION (FR-006/FR-007 portal): the spec declares no GET route for
// current consents or for the school's quiet-hours policy, so this client has
// no read. Do not invent one; callers show current state as "not known".

import { backendApi } from './backendApi';

// ---- Closed vocabularies (mirror backend/src/common/capabilities/alumni-jobs-community.capabilities.ts) ----

export const ALUMNI_COMMUNICATION_PURPOSES = [
  'NEWSLETTER',
  'EVENT_REMINDER',
  'EMERGENCY',
  'FUNDRAISING',
] as const;
export type AlumniCommunicationPurpose = (typeof ALUMNI_COMMUNICATION_PURPOSES)[number];

/** Channels named by BLUEPRINT 24.7; none is approved for sending yet (O-09-1). */
export const ALUMNI_COMMUNICATION_CHANNELS = ['EMAIL', 'SMS', 'WHATSAPP'] as const;
export type AlumniCommunicationChannel = (typeof ALUMNI_COMMUNICATION_CHANNELS)[number];

/** Paid channels need a separate cost-owner approval before any provider call. */
export const ALUMNI_PAID_CHANNELS: readonly AlumniCommunicationChannel[] = ['SMS', 'WHATSAPP'];

export const ALUMNI_FREQUENCY_PERIODS = ['WEEK', 'MONTH', 'QUARTER'] as const;
export type AlumniFrequencyPeriod = (typeof ALUMNI_FREQUENCY_PERIODS)[number];

/** DTO bounds for max_per_period. */
export const ALUMNI_MAX_PER_PERIOD_MIN = 1;
export const ALUMNI_MAX_PER_PERIOD_MAX = 31;

// ---- Wire types ----

/** Body of AlumniCommunicationConsentDto minus intent_id. */
export type AlumniConsentChange =
  | {
      granted: true;
      channel: AlumniCommunicationChannel;
      max_per_period: number;
      period: AlumniFrequencyPeriod;
    }
  | { granted: false; channel: AlumniCommunicationChannel };

export interface AlumniPurposeConsent {
  id: string;
  purpose: string;
  channel: string;
  max_per_period: number;
  period: string;
  receipt_id: string;
  granted_at: string;
  withdrawn_at: string | null;
}

export interface AlumniConsentChangeResult {
  consent: AlumniPurposeConsent;
  /** Queued dispatches for this purpose and channel that send-time re-check will drop; 0 on replay. */
  queued_affected: number;
  replayed: boolean;
}

// ---- Intent ----

export function newConsentIntentId(): string {
  return crypto.randomUUID();
}

/**
 * Grant or withdraw ONE purpose on ONE channel. One intent travels as the
 * `Idempotency-Key` header and the body `intent_id`; a retry of the same
 * change reuses it so the server replays instead of applying twice.
 */
export async function changeAlumniPurposeConsent(
  purpose: AlumniCommunicationPurpose,
  change: AlumniConsentChange,
  intentId: string,
): Promise<AlumniConsentChangeResult> {
  const body = change.granted
    ? {
        intent_id: intentId,
        channel: change.channel,
        granted: true,
        max_per_period: change.max_per_period,
        period: change.period,
      }
    : { intent_id: intentId, channel: change.channel, granted: false };
  const { data } = await backendApi.put<AlumniConsentChangeResult>(
    `/alumni/me/communication-consents/${encodeURIComponent(purpose)}`,
    body,
    { headers: { 'Idempotency-Key': intentId } },
  );
  return data;
}

/**
 * Fail closed: a result is trusted only when it echoes the purpose and channel
 * that were asked for. Anything else is treated as an unknown outcome.
 */
export function consentMatches(
  result: AlumniConsentChangeResult | null | undefined,
  purpose: AlumniCommunicationPurpose,
  channel: AlumniCommunicationChannel,
): result is AlumniConsentChangeResult {
  return (
    !!result &&
    typeof result.consent === 'object' &&
    result.consent !== null &&
    result.consent.purpose === purpose &&
    result.consent.channel === channel
  );
}
