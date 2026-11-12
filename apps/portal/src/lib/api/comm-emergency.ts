/**
 * features/feature-09 US-09.3 (FR-003). Emergency incident client.
 * Routes: backend/src/communication/emergency/comm-emergency.controller.ts.
 * Every step carries intent_id (matching Idempotency-Key) and the school the
 * incident belongs to. No body carries a priority, role or channel field.
 */

import { idempotentPost } from './comm-safety';

export type EmergencyState =
  | 'initiated'
  | 'confirmed'
  | 'escalated'
  | 'acknowledged'
  | 'cancelled'
  | 'closed';

export interface EmergencyIncident {
  id: string;
  organization_id: string;
  state: EmergencyState | string;
  purpose_code: string;
  template_key: string | null;
  confirmations: number;
  exception_reason: string | null;
  after_action_ref: string | null;
  created_at: string;
  updated_at: string;
}

export interface EmergencyStep {
  id: string;
  incident_id: string;
  seq: number;
  kind: string;
  /** Incident state after this step. */
  state: EmergencyState | string;
  created_at: string;
}

interface Scoped {
  intent_id: string;
  organization_id: string;
}

export function initiateIncident(
  input: Scoped & { authority_ref: string; purpose_code: string; template_key?: string | null },
): Promise<EmergencyIncident> {
  return idempotentPost<EmergencyIncident>('/emergency/incidents', { ...input });
}

const step = (id: string, action: string) => `/emergency/incidents/${id}/${action}`;

export function confirmIncident(id: string, input: Scoped): Promise<EmergencyStep> {
  return idempotentPost<EmergencyStep>(step(id, 'confirm'), { ...input });
}

export const EXCEPTION_REASON_MIN = 10;

export function recordConfirmationException(
  id: string,
  input: Scoped & { reason: string },
): Promise<EmergencyStep> {
  return idempotentPost<EmergencyStep>(step(id, 'exception'), { ...input });
}

export const ESCALATE_MAX_RECIPIENTS = 100;

export function escalateIncident(
  id: string,
  input: Scoped & { recipient_ids: string[]; manual_fallback_ref: string },
): Promise<EmergencyStep> {
  return idempotentPost<EmergencyStep>(step(id, 'escalate'), { ...input });
}

export function cancelIncident(
  id: string,
  input: Scoped & { reason: string },
): Promise<EmergencyStep> {
  return idempotentPost<EmergencyStep>(step(id, 'cancel'), { ...input });
}

export function closeIncident(
  id: string,
  input: Scoped & { after_action_ref: string },
): Promise<EmergencyStep> {
  return idempotentPost<EmergencyStep>(step(id, 'close'), { ...input });
}

/**
 * Staff steps allowed from each state, mirroring ALLOWED_FROM in
 * backend/src/communication/emergency/comm-emergency-rules.helper.ts. The
 * backend rechecks every one. Acknowledge is the recipient's own act and is not
 * offered on this console.
 */
export function allowedEmergencyActions(state: string): ReadonlySet<string> {
  switch (state) {
    case 'initiated':
      return new Set(['confirm', 'exception', 'cancel']);
    case 'confirmed':
      return new Set(['escalate', 'cancel']);
    case 'escalated':
      return new Set(['escalate', 'cancel']);
    case 'acknowledged':
      return new Set(['escalate', 'cancel', 'close']);
    case 'cancelled':
      return new Set(['close']);
    default:
      return new Set();
  }
}
