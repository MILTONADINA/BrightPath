/**
 * Feature 38 (BPA-TRANSPORT) officer client: vehicle safety records (US-38.1),
 * route publication and version history (US-38.2), and the outage
 * classification every transport surface uses (FR-008, US-38.6).
 *
 * All traffic goes through `backendApi` (the NestJS BFF). Copy is the server's
 * approved TRANSPORT_COPY (backend/src/common/graph-transport-policy-helper.ts);
 * the portal never authors a safety, fitness or "all aboard" claim.
 */
import { backendApi } from '../backendApi';

/** Approved operator copy, mirrored verbatim from the backend TRANSPORT_COPY. */
export const TRANSPORT_COPY = {
  headcountPrompt: 'Check the children on board yourself. This app does not replace your headcount.',
  savedOnDevice: 'Saved on this device. We will confirm when you are online.',
  handoverUnconfirmed: "We could not confirm this handover. Follow your school's procedure now.",
  notConfirmedManual: 'Not confirmed - follow the manual procedure.',
  emergencyProcess:
    "Follow your school's physical emergency process now. This report is held on this device and is not yet recorded.",
  noTripsToday: "No trips today. Follow the school's manual transport procedure.",
} as const;

/** The two status labels the server may return; nothing else is ever shown. */
export const VEHICLE_RECORDS_LABELS = ['records complete', 'records incomplete'] as const;

export interface VehicleBlocker { code: string; kind?: string }
export interface VehicleRecords {
  vehicleId: string;
  status: 'records_complete' | 'records_incomplete';
  label: (typeof VEHICLE_RECORDS_LABELS)[number];
  assignable: boolean;
  blockers: VehicleBlocker[];
}
export interface VehicleEvidenceInput { kind: string; reference: string; expires_at?: string }

export interface MinimumStop { order: number; label: string; pickupTime: string | null; dropoffTime: string | null }
export interface RoutePublication {
  routeId: string;
  state: 'published';
  version: number;
  publishedAt: string;
  stops: MinimumStop[];
  replayed: boolean;
}
export interface RouteDraft { routeId: string; state: 'draft'; stops: MinimumStop[]; learners: unknown[]; ridersEnrolled: number }
export interface RouteVersionsPage {
  data: RoutePublication[];
  meta: { limit: number; nextBeforeVersion: number | null };
  draft: RouteDraft;
}

/** Evidence kinds accept the backend token shape only (`^[a-z][a-z0-9_]{0,39}$`). */
export const EVIDENCE_KIND_PATTERN = /^[a-z][a-z0-9_]{0,39}$/;
export const ROUTE_VERSIONS_PAGE_LIMIT = 25;

export async function fetchVehicleRecords(vehicleId: string): Promise<VehicleRecords> {
  const { data } = await backendApi.get<VehicleRecords>(`/transport/vehicles/${vehicleId}/records`);
  return data;
}

/**
 * Records safety evidence on the vehicle. `intentId` is minted once per user
 * submission by the caller so a retried request replays instead of re-writing.
 */
export async function recordVehicleEvidence(
  vehicleId: string,
  evidence: VehicleEvidenceInput[],
  intentId: string,
): Promise<void> {
  await backendApi.patch(`/transport/vehicles/${vehicleId}`, { evidence, intent_id: intentId });
}

export async function publishRouteVersion(routeId: string, intentId: string): Promise<RoutePublication> {
  const { data } = await backendApi.post<RoutePublication>(`/transport/routes/${routeId}/publish`, { intent_id: intentId });
  return data;
}

export async function fetchRouteVersions(routeId: string, beforeVersion?: number): Promise<RouteVersionsPage> {
  const params: Record<string, string> = { limit: String(ROUTE_VERSIONS_PAGE_LIMIT) };
  if (beforeVersion !== undefined) params.before_version = String(beforeVersion);
  const { data } = await backendApi.get<RouteVersionsPage>(`/transport/routes/${routeId}/versions`, { params });
  return data;
}

// ------------------------------------------------------------- outage

/** Typed refusals: the server decided and nothing was recorded (no outage). */
export const TRANSPORT_REFUSAL_CODES = [
  'TRANSPORT.CAPACITY.EXCEEDED',
  'TRANSPORT.CONSENT.REQUIRED',
  'TRANSPORT.TRIP.WRONG',
  'TRANSPORT.AUTHORITY.STALE',
  'TRANSPORT.HANDOVER.UNVERIFIED',
  'TRANSPORT.VEHICLE.RECORDS_INCOMPLETE',
  'TRANSPORT.CUSTODY.NOT_BOARDED',
  'TRANSPORT.HANDOVER.UNCERTAIN_OPEN',
  'TRANSPORT.HANDOVER.NOT_OPEN',
  'TRANSPORT.ACTOR.NOT_AUTHORIZED',
  'TRANSPORT.ROUTE.NOT_PUBLISHED',
  'TRANSPORT.CUSTODY.OPEN',
] as const;

export type TransportOutcome =
  | { kind: 'refused'; code: string }
  | { kind: 'unconfirmed'; code: string | null };

/** Reads the envelope code (`{ error: { code } }` or legacy `{ code }`). */
export function transportErrorCode(error: unknown): string | null {
  const response = (error as { response?: { data?: unknown } } | null)?.response;
  const data = response?.data;
  if (typeof data !== 'object' || data === null) return null;
  const nested = (data as { error?: unknown }).error;
  const code = typeof nested === 'object' && nested !== null
    ? (nested as { code?: unknown }).code
    : (data as { code?: unknown }).code;
  return typeof code === 'string' ? code : null;
}

/**
 * Classifies a failed transport call by its code, never by HTTP status. Only a
 * registered refusal counts as a decided outcome; anything else (no response,
 * outage, throttling, release authority unavailable, unknown) is unconfirmed,
 * so the UI shows the manual procedure instead of any custody or status claim.
 */
export function classifyTransportFailure(error: unknown): TransportOutcome {
  const code = transportErrorCode(error);
  if (code !== null && (TRANSPORT_REFUSAL_CODES as readonly string[]).includes(code)) {
    return { kind: 'refused', code };
  }
  return { kind: 'unconfirmed', code };
}
