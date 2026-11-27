/**
 * Feature 33 (BPA-SECURITY-OPERATIONS) wire shapes, mirrored from the backend
 * projections in backend/src/security-ops (projectVisitorEntry, roundView,
 * incidentSummary, readEvidence, projectWorkOrder). The backend is the source
 * of truth; these types never add a field the server does not send.
 */

export interface SecurityOpsKeysetPage<T> {
  data: T[];
  has_more: boolean;
  next_cursor: string | null;
}

export type VisitorEntryState = 'on_site' | 'departed' | 'expired_not_confirmed_departed';
export const VISITOR_OPTIONAL_FIELDS = ['id_document_number', 'phone', 'email'] as const;
export type VisitorOptionalField = (typeof VISITOR_OPTIONAL_FIELDS)[number];

export interface SecurityVisitorEntry {
  id: string;
  visitor_name: string;
  purpose: string;
  host_name: string | null;
  id_document_number?: string;
  phone?: string;
  email?: string;
  retention_class: string;
  procedure_version: number;
  staff_performed_procedure: boolean;
  cleared: false;
  entered_at: string;
  exited_at: string | null;
  expired_at: string | null;
  state: VisitorEntryState;
  corrections: number;
}

export interface SecurityRoundAssignment {
  id: string;
  round_id: string;
  window_start: string;
  window_end: string;
  required_checkpoints: unknown;
  created_at: string;
}

export interface SecurityRoundObservation {
  id: string;
  round_id: string;
  checkpoint: string;
  captured_at: string;
  synced_at: string;
  location_present: boolean;
  late: boolean;
  status: string;
}

export interface SecurityRoundView {
  round_id: string;
  window_start: string;
  window_end: string;
  required_checkpoints: unknown;
  /** Server-computed (FR-011); the portal never derives it. */
  state: 'completed' | 'incomplete' | 'flagged';
  /** Server text: "N of M checkpoints observed". */
  progress: string;
  observed: number;
  required: number;
  missing: string[];
  non_qualifying: string[];
  observations: SecurityRoundObservation[];
}

export interface SecurityIncidentSummary {
  id: string;
  incident_type: string;
  severity: string;
  title: string;
  location: string;
  occurred_at: string | null;
  status: string | null;
  retention_class?: string | null;
  legal_hold?: boolean;
  external_reports?: string[];
}

export interface SecurityTypedReference {
  kind: string;
  reference: string;
}

export interface SecurityEvidenceVersion {
  version: number;
  description: string;
  persons_involved: string[] | null;
  witnesses: string[] | null;
  typed_references: SecurityTypedReference[] | null;
  reason: string;
  created_at: string;
}

export interface SecurityIncidentEvidenceRead {
  incident: SecurityIncidentSummary;
  reader_role: 'reporter' | 'handler' | 'reviewer';
  current: SecurityEvidenceVersion | null;
  versions: SecurityEvidenceVersion[];
}

export type WorkOrderSiteSafety = 'not_decided' | 'decided_safe' | 'decided_not_safe';

export interface FacilityWorkOrder {
  id: string;
  type_code: string;
  title: string;
  location_label: string;
  linked_security_incident_id: string | null;
  linked_maintenance_request_id: string | null;
  status: string;
  created_by: string;
  assignee_id: string | null;
  approver_id: string | null;
  completed_by: string | null;
  completed_at: string | null;
  site_safety: WorkOrderSiteSafety;
  created_at: string;
}

/** Required checkpoints are JSON on the server; only strings are labels. */
export function checkpointLabels(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.filter((c): c is string => typeof c === 'string') : [];
}

/** Unwrap the `{ success, data }` envelope; a bare payload passes through. */
export function unwrapSecurityOps<T>(body: unknown): T {
  if (body && typeof body === 'object' && 'success' in body && 'data' in body) {
    return (body as { data: T }).data;
  }
  return body as T;
}
