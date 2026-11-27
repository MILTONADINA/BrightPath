/**
 * Feature 38 (BPA-TRANSPORT) officer actions: learner-to-trip assignment
 * (US-38.3), uncertain-handover resolution (US-38.5, FR-002) and incident
 * report listing plus human escalation (US-38.7, FR-009/FR-010).
 *
 * Wire shapes mirror the backend DTOs verbatim:
 *  - POST /transport/assignments            AssignStudentDto / AssignStudentResponseDto
 *  - GET  /transport/trips/:tripId/manifest ManifestResponseDto
 *  - POST /transport/trips/:tripId/handovers/:eventId/resolutions
 *                                           ResolveHandoverDto / HandoverResolutionResponseDto
 *  - GET  /transport/incidents              IncidentListQueryDto / IncidentListResponseDto
 *  - POST /transport/incidents/:id/escalations
 *                                           EscalateIncidentDto / EscalationResponseDto
 *
 * Every effectful call carries a caller-minted intent id (one per user
 * submission, reused on retry) so a replay returns the first result.
 * All traffic goes through `backendApi`; the server makes no outbound call.
 */
import { backendApi } from '../backendApi';

// ------------------------------------------------------------ capabilities

/** Capability labels from backend/src/common/graph-transport-policy-helper.ts. */
export const TRANSPORT_ACTION_CAPABILITIES = {
  assign: 'transport.assignment.create',
  resolveHandover: 'transport.handover.resolve',
  escalateIncident: 'transport.incident.escalate',
} as const;
export type TransportActionCapability =
  (typeof TRANSPORT_ACTION_CAPABILITIES)[keyof typeof TRANSPORT_ACTION_CAPABILITIES];

/**
 * Deny by default: an action renders only when the capability is explicitly
 * granted. No server projection of capabilities to the portal exists yet
 * (OWNER-GRANT-001 undecided), so callers pass an empty grant set until one
 * does. The server stays authoritative either way.
 */
export function holdsTransportCapability(
  granted: readonly string[] | undefined,
  capability: TransportActionCapability,
): boolean {
  return Array.isArray(granted) && granted.includes(capability);
}

// ------------------------------------------------------------ assignment

export interface TransportTripSeatInput {
  studentId: string;
  tripId: string;
  consentRef: string;
  intentId: string;
}
export interface TransportTripSeat {
  id: string;
  tripId: string;
  studentId: string;
  status: 'assigned' | 'ended' | 'cancelled';
}
export interface TransportTripSeatResult {
  assignment?: TransportTripSeat;
  replayed?: boolean;
}

/** Trip-mode assignment: capacity, vehicle records, custody and consent are server checks. */
export async function assignLearnerToTripSeat(input: TransportTripSeatInput): Promise<TransportTripSeatResult> {
  const { data } = await backendApi.post<TransportTripSeatResult>('/transport/assignments', {
    studentId: input.studentId,
    tripId: input.tripId,
    consentRef: input.consentRef.trim(),
    intentId: input.intentId,
  });
  return data;
}

/** Officer-facing refusal copy, keyed by registered error code; never names another learner. */
export const ASSIGNMENT_REFUSAL_TEXT: Record<string, string> = {
  'TRANSPORT.CAPACITY.EXCEEDED': 'Not assigned: this trip has no free seat. The last seat was taken.',
  'TRANSPORT.VEHICLE.RECORDS_INCOMPLETE': 'Not assigned: the vehicle records are incomplete.',
  'TRANSPORT.CONSENT.REQUIRED': 'Not assigned: the guardian custody or transport consent on record is missing.',
  'TRANSPORT.ROUTE.NOT_PUBLISHED': 'Not assigned: the route for this trip is not published.',
  'TRANSPORT.ACTOR.NOT_AUTHORIZED': 'You are not able to make this assignment.',
};

// ------------------------------------------------------------ manifest

export type ManifestLearnerState = 'assigned' | 'boarded' | 'alighted' | 'uncertain';
export interface TransportManifestLearner {
  studentId: string;
  name: string;
  admissionNumber: string;
  state: ManifestLearnerState;
  /**
   * The open `uncertain` custody event id. NOT in the current
   * ManifestResponseDto projection (open question US-38.5): until the server
   * returns it, the resolve action has no event to target and stays disabled.
   */
  uncertainEventId?: string;
}
export interface TransportManifestCounts {
  total: number;
  assigned: number;
  boarded: number;
  alighted: number;
  uncertain: number;
}
export interface TransportManifest {
  tripId: string;
  tripDate: string;
  learners: TransportManifestLearner[];
  counts: TransportManifestCounts;
  progressText: string;
  physicalHeadcountRequired: boolean;
  headcountPrompt: string;
  overCapacity: boolean;
}

export async function fetchTransportTripManifest(tripId: string): Promise<TransportManifest> {
  const { data } = await backendApi.get<TransportManifest>(`/transport/trips/${tripId}/manifest`);
  return data;
}

// ------------------------------------------------------------ handover resolution

export interface HandoverResolutionInput {
  /** Client id of the appended resolution event; the replay key. */
  resolutionId: string;
  reason: string;
  verificationRef: string;
  recipientRef?: string;
}
export interface HandoverResolutionResult {
  event: { id: string; tripId: string; studentId: string; kind: string; capturedAt: string; resolvesEventId?: string };
  state: 'alighted';
  duplicate: boolean;
}

export async function resolveUncertainHandover(
  tripId: string,
  eventId: string,
  input: HandoverResolutionInput,
): Promise<HandoverResolutionResult> {
  const recipientRef = input.recipientRef?.trim();
  const { data } = await backendApi.post<HandoverResolutionResult>(
    `/transport/trips/${tripId}/handovers/${eventId}/resolutions`,
    {
      resolution_id: input.resolutionId,
      reason: input.reason.trim(),
      verification_ref: input.verificationRef.trim(),
      ...(recipientRef ? { recipient_ref: recipientRef } : {}),
    },
  );
  return data;
}

/** A resolution is confirmed only by the server's appended event for this uncertain event. */
export function isConfirmedResolution(result: HandoverResolutionResult | undefined, eventId: string): boolean {
  return !!result && result.event?.kind === 'uncertain_resolved' && result.event?.resolvesEventId === eventId;
}

// ------------------------------------------------------------ incidents

export const INCIDENT_PAGE_LIMIT = 25;
export const INCIDENT_PAGE_MAX = 100;

export interface TransportIncidentListItem {
  id: string;
  tripId: string;
  kind: string;
  escalationState: 'none' | 'escalated';
  location: { present: boolean; label: string | null };
  capturedAt: string;
}
export interface TransportIncidentPage {
  data: TransportIncidentListItem[];
  meta: { limit: number; nextCursor: string | null };
}

export async function fetchTransportIncidentReports(after?: string, limit = INCIDENT_PAGE_LIMIT): Promise<TransportIncidentPage> {
  const bounded = Math.min(Math.max(1, Math.trunc(limit)), INCIDENT_PAGE_MAX);
  const params: Record<string, string> = { limit: String(bounded) };
  if (after) params.after = after;
  const { data } = await backendApi.get<TransportIncidentPage>('/transport/incidents', { params });
  return data;
}

/** Authority-class tokens match the backend TOKEN pattern. */
export const AUTHORITY_CLASS_PATTERN = /^[a-z][a-z0-9_]{1,39}$/;

export interface IncidentEscalationInput {
  intentId: string;
  authorityClass: string;
  reason: string;
}
export interface IncidentEscalationResult {
  escalation: { id: string; incidentId: string; authorityClass: string; escalatedAt: string };
  incident: { id: string; escalationState: 'escalated' };
  outboundContact: 'never';
  duplicate: boolean;
}

/** Records a human escalation act; the server contacts no one. */
export async function escalateTransportIncident(
  incidentId: string,
  input: IncidentEscalationInput,
): Promise<IncidentEscalationResult> {
  const { data } = await backendApi.post<IncidentEscalationResult>(`/transport/incidents/${incidentId}/escalations`, {
    intent_id: input.intentId,
    authority_class: input.authorityClass,
    reason: input.reason.trim(),
  });
  return data;
}
