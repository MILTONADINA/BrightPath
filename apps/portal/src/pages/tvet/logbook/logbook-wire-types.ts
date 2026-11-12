/**
 * Wire types for the placement logbook attestation surface (feature-92
 * US-92.4, US-92.7). They mirror backend/src/tvet/dto (logbook-attest,
 * logbook-evidence, logbook-sync, placement-supervision, placement-case).
 * Replace with the generated shared projection once it exports them; do not
 * add fields the backend does not return.
 */

export type LogbookClaimState =
  | 'claimed'
  | 'attested_by_learner'
  | 'attested_by_supervisor'
  | 'disputed'
  | 'superseded';

export interface LogbookClaimStateResult {
  entry_id: string;
  entry_version: number;
  claim_state: LogbookClaimState;
  learner_attested: boolean;
  supervisor_attested: boolean;
  open_dispute_id: string | null;
  supervisor_attestation_pending: boolean;
}

export interface SupervisorEvidenceItem {
  id: string;
  entry_version: number;
  purpose: string;
  /** quarantined evidence never satisfies minimum evidence */
  scan_state: string;
}

export interface SupervisorLogEntry {
  id: string;
  entry_version: number;
  entry_date: string;
  week_number: number | null;
  hours_worked: number | null;
  activities_description: string;
  skills_learned: string | null;
  /** Supervisor attestations on this exact version whose signer authority was in force. */
  counted_supervisor_attestations: number;
  /** Supervisor attestations on this version that do not count. */
  uncounted_supervisor_attestations: number;
  learner_attested: boolean;
  verification: 'unverified_claim' | 'attested';
  evidence: SupervisorEvidenceItem[];
}

export interface SupervisorPlacementView {
  placement: {
    id: string;
    status: string;
    start_date: string;
    end_date: string;
    assignment_id: string;
  };
  entries: SupervisorLogEntry[];
  page: number;
  limit: number;
  has_more: boolean;
}

/** Raw staff logbook row (GET /tvet/attachments/:id/logbook), used for correction history. */
export interface LogbookHistoryRow {
  id: string;
  entry_version: number;
  entry_date: string;
  activities_description: string;
  hours_worked?: number | null;
  supersedes_id?: string | null;
  created_at?: string;
}

export interface LogAttestation {
  id: string;
  logbook_id: string;
  entry_version: number;
  kind: 'learner' | 'supervisor';
  signer_id: string;
  server_received_at: string;
}

export interface LogDispute {
  id: string;
  logbook_id: string;
  entry_version: number;
  reason: string;
}

export interface LogDeviceAck {
  device_id: string;
  last_acknowledged_seq: number;
  acknowledged_entries: number;
  last_server_received_at: string;
}

export interface LogDeviceAckPage {
  items: LogDeviceAck[];
  page: number;
  limit: number;
  has_more: boolean;
}

export const PLACEMENT_CASE_OPEN_KINDS = [
  'employer_outage',
  'changed_supervisor',
  'unsafe_placement',
  'disputed_entry',
  'device_loss',
  'early_termination',
] as const;
export type PlacementCaseKind = (typeof PLACEMENT_CASE_OPEN_KINDS)[number];

export type PlacementCaseRoute =
  | 'emergency'
  | 'transfer'
  | 'review'
  | 'explicit_incomplete'
  | 'truthful_loss';

export interface PlacementCaseRouteRecord {
  id: string;
  route: PlacementCaseRoute;
  base_case_version: number;
  outcome_id: string | null;
  closes_case: boolean;
  decided_by: string;
  created_at: string;
}

export interface PlacementCase {
  id: string;
  placement_id: string;
  kind: PlacementCaseKind;
  state: 'open' | 'routed' | 'closed';
  case_version: number;
  owner_id: string;
  suspended_placement: boolean;
  subject_id: string | null;
  declared_unsynced_count: number | null;
  synced_entry_count: number | null;
  reason: string;
  created_at: string;
  routes?: PlacementCaseRouteRecord[];
}

export interface PlacementCasePage {
  data: PlacementCase[];
  next_cursor: string | null;
}

export interface PlacementCaseCatalogueEntry {
  kind: string;
  authoritative: string;
  denialCode: string | null;
  signal: string;
  containment: string;
  recoveryRoutes: PlacementCaseRoute[];
}
