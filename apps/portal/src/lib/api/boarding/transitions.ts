/**
 * Boarding custody transitions: departure, handover and return (US-06.6,
 * US-06.7, US-06.8; FR-006, FR-007, FR-008).
 *
 * Three separate operations, each with its own evidence. Approved leave is not
 * a departure; a leave approval, guardian label or contact number cannot
 * authorize a handover (the recipient is an explicit authorization reference);
 * an expected return time is not an arrival. Every call is online only and
 * carries one intent per user attempt; nothing is queued.
 */

import { backendApi } from '../backendApi';
import { boundedLimit, intentConfig, unwrapData, type MutationIntent } from './intent';

/** RecordDepartureDto, exactly. */
export interface RecordDepartureInput {
  leave_id: string;
  /** Observed departure time (ISO 8601). */
  departed_at: string;
  /** Recipient evidence: who received the learner at the gate. */
  recipient_name: string;
  recipient_relationship: string;
}

/** RecordHandoverDto, exactly. There is no label, phone or free-text recipient field. */
export interface RecordHandoverInput {
  leave_id: string;
  /** Active recipient authorization the handover is made to. */
  recipient_authorization_id: string;
  /** Observed handover time (ISO 8601). */
  handed_over_at: string;
  /** Reference to the minimum evidence kept (no contact data). */
  evidence_ref: string;
}

/** RecordReturnDto, exactly. `arrived_at` is the observed arrival, never the expected return. */
export interface RecordReturnInput {
  leave_id: string;
  arrived_at: string;
}

/** The transition row the backend stores; only the id and times are shown. */
export interface CustodyTransitionRow {
  id: string;
  leave_id?: string;
  exeat_id?: string;
  departed_at?: string | null;
  handed_over_at?: string | null;
  arrived_at?: string | null;
  sign_in_time?: string | null;
  created_at?: string;
}

export async function recordDeparture(
  input: RecordDepartureInput,
  intent: MutationIntent,
): Promise<CustodyTransitionRow> {
  const body = {
    intent_id: intent.intentId,
    leave_id: input.leave_id,
    departed_at: input.departed_at,
    recipient_name: input.recipient_name,
    recipient_relationship: input.recipient_relationship,
  };
  const { data } = await backendApi.post('/boarding/departures', body, intentConfig(intent));
  return unwrapData<CustodyTransitionRow>(data);
}

export async function recordHandover(
  input: RecordHandoverInput,
  intent: MutationIntent,
): Promise<CustodyTransitionRow> {
  const body = {
    intent_id: intent.intentId,
    leave_id: input.leave_id,
    recipient_authorization_id: input.recipient_authorization_id,
    handed_over_at: input.handed_over_at,
    evidence_ref: input.evidence_ref,
  };
  const { data } = await backendApi.post('/boarding/handovers', body, intentConfig(intent));
  return unwrapData<CustodyTransitionRow>(data);
}

export async function recordReturn(
  input: RecordReturnInput,
  intent: MutationIntent,
): Promise<CustodyTransitionRow> {
  const body = {
    intent_id: intent.intentId,
    leave_id: input.leave_id,
    arrived_at: input.arrived_at,
  };
  const { data } = await backendApi.post('/boarding/returns', body, intentConfig(intent));
  return unwrapData<CustodyTransitionRow>(data);
}

/** One open return discrepancy: ids, kind and times only (no welfare or contact detail). */
export interface ReturnDiscrepancyRow {
  id: string;
  exeat_id: string;
  kind: string;
  observed_at: string | null;
  created_at: string;
  status: string;
}

/** GET /boarding/return-discrepancies (bounded, at most 100). */
export async function listReturnDiscrepancies(limit?: number): Promise<ReturnDiscrepancyRow[]> {
  const { data } = await backendApi.get('/boarding/return-discrepancies', {
    params: { limit: boundedLimit(limit) },
  });
  const rows = unwrapData<unknown>(data);
  return Array.isArray(rows) ? (rows as ReturnDiscrepancyRow[]) : [];
}
