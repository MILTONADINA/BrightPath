/**
 * Conduct and due process API (feature 60) - staff conduct workspace.
 *
 * Every call goes through the NestJS backend (`backendApi`); the portal never
 * reads conduct data from Supabase. Lists are bounded (limit <= 100, keyset
 * cursor where the backend offers one). Effectful calls carry a stable
 * `intent_id` in the body and the same value as the `Idempotency-Key` header so
 * a retry of the same intent yields one effect (SECURITY_SPEC 1.5).
 *
 * The backend is authoritative for every gate. Client-side readiness checks in
 * the conduct pages only explain why an action is off; they never grant one.
 */

import { backendApi } from '../backendApi';

/** Purpose partitions of one conduct case (FR-008). */
export type ConductPartition =
  | 'allegation'
  | 'witness'
  | 'protected_evidence'
  | 'safeguarding'
  | 'appeal'
  | 'outcome';

/** Versioned case-fact kinds (FR-003). */
export type ConductFactKind =
  | 'protective_measure'
  | 'investigation'
  | 'allegation'
  | 'evidence_disclosure'
  | 'finding'
  | 'sanction'
  | 'appeal'
  | 'correction'
  | 'restoration';

export const CONDUCT_MAX_PAGE = 100;
export const CONDUCT_DEFAULT_PAGE = 25;

function boundedLimit(limit: number | undefined): number {
  const value = limit ?? CONDUCT_DEFAULT_PAGE;
  return Math.min(Math.max(Math.trunc(value), 1), CONDUCT_MAX_PAGE);
}

// ============================================================================
// CASE LIST (GET /disciplinary/conduct/cases - keyset cursor, limit <= 100)
// ============================================================================

/** One case row. Only partitions the caller holds a current grant for are named as granted. */
export interface ConductCaseSummary {
  incident_id: string;
  allegation_id: string | null;
  learner_status: string;
  reported_at: string | null;
  granted_partitions: ConductPartition[];
  withheld_partitions: ConductPartition[];
}

export interface ConductCasePage {
  items: ConductCaseSummary[];
  next_cursor: string | null;
}

export async function fetchConductCases(params: {
  cursor?: string | null;
  limit?: number;
}): Promise<ConductCasePage> {
  const { data } = await backendApi.get<ConductCasePage>(
    '/disciplinary/conduct/cases',
    {
      params: {
        limit: boundedLimit(params.limit),
        ...(params.cursor ? { cursor: params.cursor } : {}),
      },
    },
  );
  return {
    items: Array.isArray(data?.items) ? data.items : [],
    next_cursor: data?.next_cursor ?? null,
  };
}

// ============================================================================
// ALLEGATION READ (GET /disciplinary/allegations/:id - partitioned view)
// ============================================================================

/** Minimum view; ungranted keys are absent. */
export interface ConductAllegationView {
  allegationId?: string;
  learnerStatus?: string;
  narrative?: string;
  reporterUserId?: string;
  witnessNames?: string[];
  evidenceIds?: string[];
  safeguardingNote?: string | null;
  outcomeSummary?: string | null;
  appealSummary?: string | null;
}

export interface ConductAllegationRead {
  view: ConductAllegationView;
  granted_partitions: ConductPartition[];
  denied_partitions: ConductPartition[];
}

export async function fetchConductAllegation(
  allegationId: string,
): Promise<ConductAllegationRead> {
  const { data } = await backendApi.get<ConductAllegationRead>(
    `/disciplinary/allegations/${encodeURIComponent(allegationId)}`,
  );
  return data;
}

// ============================================================================
// VERSIONED CASE FACTS (GET /disciplinary/incidents/:id/facts)
// ============================================================================

export interface ConductCaseFact {
  id: string;
  fact_kind: ConductFactKind;
  fact_version: number;
  reason_code: string;
  authority_actor: string;
  created_at: string;
}

export async function fetchConductFacts(
  incidentId: string,
  factKind: ConductFactKind,
  limit?: number,
): Promise<ConductCaseFact[]> {
  const { data } = await backendApi.get<ConductCaseFact[]>(
    `/disciplinary/incidents/${encodeURIComponent(incidentId)}/facts`,
    { params: { fact_kind: factKind, limit: boundedLimit(limit) } },
  );
  return Array.isArray(data) ? data : [];
}

// ============================================================================
// PROTECTIVE MEASURES (GET /disciplinary/incidents/:id/protective-measures)
// ============================================================================

export type ProtectiveMeasureStatus = 'active' | 'review_overdue' | 'expired' | 'ended';

export interface ConductProtectiveMeasure {
  id: string;
  action: string;
  safety_authority_id: string;
  created_at: string;
  review_by: string;
  expires_at: string;
  status: ProtectiveMeasureStatus;
  last_review_decision?: 'continue' | 'extend' | 'end' | null;
}

export async function fetchProtectiveMeasures(
  incidentId: string,
  limit?: number,
): Promise<ConductProtectiveMeasure[]> {
  const { data } = await backendApi.get<ConductProtectiveMeasure[]>(
    `/disciplinary/incidents/${encodeURIComponent(incidentId)}/protective-measures`,
    { params: { limit: boundedLimit(limit) } },
  );
  return Array.isArray(data) ? data : [];
}

// ============================================================================
// HEARINGS OF ONE CASE (GET /disciplinary/hearings?incidentId - one bounded page)
// ============================================================================

/** Hearing row fields the conduct workspace shows (no learner identifiers). */
export interface ConductHearingSummary {
  id: string;
  hearing_date: string;
  venue?: string | null;
  is_final?: boolean | null;
}

export async function fetchCaseHearings(
  incidentId: string,
): Promise<ConductHearingSummary[]> {
  const { data } = await backendApi.get<{ data?: ConductHearingSummary[] }>(
    '/disciplinary/hearings',
    { params: { incidentId, page: 1, limit: CONDUCT_DEFAULT_PAGE } },
  );
  const rows = Array.isArray(data?.data) ? data.data : [];
  return rows.map((row) => ({
    id: row.id,
    hearing_date: row.hearing_date,
    venue: row.venue ?? null,
    is_final: row.is_final ?? null,
  }));
}

// ============================================================================
// HEARING FAIR-PROCESS STATUS AND RECEIPTS (FR-006, FR-010, US-60.4)
// ============================================================================

export type HearingReceiptKind =
  | 'notice_delivered'
  | 'accommodation_required'
  | 'accommodation_provided'
  | 'participant_present'
  | 'absence_recorded';

export type HearingPartyRole = 'learner' | 'advocate' | 'guardian';

export interface HearingReceipt {
  id: string;
  receipt_kind: HearingReceiptKind;
  party_role: HearingPartyRole | null;
  accessible: boolean;
  /** School-local day (YYYY-MM-DD). */
  delivered_on: string | null;
  created_at: string;
}

/**
 * GET /disciplinary/hearings/:id/fair-process (requested from the backend
 * group in wiring.md). Until it answers, the scheduler keeps Finalize off.
 */
export interface HearingFairProcessStatus {
  hearing_id: string;
  /** School-local hearing day (YYYY-MM-DD). */
  hearing_date: string;
  is_final: boolean;
  receipts: HearingReceipt[];
  /** Approved fair-process exception id, or null when none is recorded. */
  approved_exception_id: string | null;
  allegations_total: number;
  allegations_decided: number;
}

export async function fetchHearingFairProcess(
  hearingId: string,
): Promise<HearingFairProcessStatus> {
  const { data } = await backendApi.get<HearingFairProcessStatus>(
    `/disciplinary/hearings/${encodeURIComponent(hearingId)}/fair-process`,
  );
  return {
    ...data,
    receipts: Array.isArray(data?.receipts) ? data.receipts : [],
    approved_exception_id: data?.approved_exception_id ?? null,
  };
}

export interface RecordHearingReceiptInput {
  intent_id: string;
  receipt_kind: HearingReceiptKind;
  party_role?: HearingPartyRole;
  accessible?: boolean;
  delivered_on?: string;
}

export interface RecordedHearingReceipt {
  id?: string;
  replayed?: boolean;
}

export async function recordHearingReceipt(
  hearingId: string,
  input: RecordHearingReceiptInput,
): Promise<RecordedHearingReceipt> {
  const { data } = await backendApi.post<RecordedHearingReceipt>(
    `/disciplinary/hearings/${encodeURIComponent(hearingId)}/receipts`,
    input,
    { headers: { 'Idempotency-Key': input.intent_id } },
  );
  return data;
}

export interface FinalizeHearingInput {
  /** Stable per finalize attempt; sent as Idempotency-Key. */
  intent_id: string;
  decision: string;
  notes: string;
}

/**
 * Finalize through POST /disciplinary/hearings/:id/outcome. The backend refuses
 * with 422 and a gate code until the fair-process receipts bind (FR-010).
 */
export async function finalizeConductHearing(
  hearingId: string,
  input: FinalizeHearingInput,
): Promise<{ id?: string; is_final?: boolean }> {
  const { data } = await backendApi.post<{ id?: string; is_final?: boolean }>(
    `/disciplinary/hearings/${encodeURIComponent(hearingId)}/outcome`,
    { decision: input.decision, notes: input.notes },
    { headers: { 'Idempotency-Key': input.intent_id } },
  );
  return data;
}
