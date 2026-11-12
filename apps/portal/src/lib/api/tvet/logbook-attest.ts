/**
 * TVET API — placement logbook attestation, disputes, corrections, offline
 * sync provenance and recovery cases (feature-92 US-92.4, US-92.7).
 *
 * Every caller goes through the NestJS backend (`backendApi`). Every mutation
 * carries a caller-supplied `intent_id` (kept stable for one user action so a
 * retry replays the stored result) and the same value as the
 * `Idempotency-Key` header. Version-bound mutations send the exact version the
 * user read (`entry_version` / `base_version` / `base_case_version`); the
 * portal never retries a stale version on its own.
 */

import { backendApi } from '../backendApi';
import type {
  LogAttestation,
  LogbookClaimStateResult,
  LogbookHistoryRow,
  LogDeviceAckPage,
  LogDispute,
  PlacementCase,
  PlacementCaseCatalogueEntry,
  PlacementCaseKind,
  PlacementCasePage,
  PlacementCaseRoute,
  PlacementCaseRouteRecord,
  SupervisorEvidenceItem,
  SupervisorPlacementView,
} from '@/pages/tvet/logbook/logbook-wire-types';

export type {
  LogAttestation,
  LogbookClaimState,
  LogbookClaimStateResult,
  LogbookHistoryRow,
  LogDeviceAck,
  LogDeviceAckPage,
  LogDispute,
  PlacementCase,
  PlacementCaseCatalogueEntry,
  PlacementCaseKind,
  PlacementCasePage,
  PlacementCaseRoute,
  PlacementCaseRouteRecord,
  SupervisorEvidenceItem,
  SupervisorLogEntry,
  SupervisorPlacementView,
} from '@/pages/tvet/logbook/logbook-wire-types';
export { classifyLogbookError } from '@/pages/tvet/logbook/logbook-errors';

/** backendApi unwraps the {success,data} envelope; tolerate a wrapped legacy shape. */
function unwrap<T>(data: unknown): T {
  if (data && typeof data === 'object' && 'success' in data && 'data' in data) {
    return (data as { data: T }).data;
  }
  return data as T;
}

const clampLimit = (limit: number) => Math.min(Math.max(Math.trunc(limit), 1), 100);

async function post<T>(path: string, body: { intent_id: string } & Record<string, unknown>): Promise<T> {
  const { data } = await backendApi.post(path, body, {
    headers: { 'Idempotency-Key': body.intent_id },
  });
  return unwrap<T>(data);
}

async function get<T>(path: string, params?: Record<string, unknown>): Promise<T> {
  const { data } = await backendApi.get(path, params ? { params } : undefined);
  return unwrap<T>(data);
}

// ---------------------------------------------------------------- reads

/** Purpose-scoped supervisor view: assigned placement only, current versions only. */
export const fetchSupervisorPlacementView = (placementId: string, page = 1, limit = 25) =>
  get<SupervisorPlacementView>(`/tvet/supervisor/placements/${placementId}/view`, {
    page,
    limit: clampLimit(limit),
  });

export const fetchLogbookClaimState = (entryId: string) =>
  get<LogbookClaimStateResult>(`/tvet/logbook/${entryId}/claim-state`);

/** Staff logbook list (complete or 413 over its ceiling); feeds correction history. */
export const fetchLogbookHistoryRows = (placementId: string) =>
  get<LogbookHistoryRow[]>(`/tvet/attachments/${placementId}/logbook`);

/** Learner door only: server-acknowledged entries per device for one placement. */
export const fetchLogSyncDevices = (placementId: string, page = 1, limit = 100) =>
  get<LogDeviceAckPage>(`/tvet/attachments/${placementId}/log-sync/devices`, {
    page,
    limit: clampLimit(limit),
  });

export const fetchPlacementCaseCatalogue = () =>
  get<PlacementCaseCatalogueEntry[]>('/tvet/placement-cases/catalogue');

export const fetchPlacementCases = (placementId: string, cursor?: string, limit = 20) =>
  get<PlacementCasePage>(`/tvet/attachments/${placementId}/cases`, {
    limit: clampLimit(limit),
    ...(cursor ? { cursor } : {}),
  });

export const fetchPlacementCase = (caseId: string) =>
  get<PlacementCase>(`/tvet/placement-cases/${caseId}`);

// ---------------------------------------------------------------- attest

export interface AttestInput {
  entryId: string;
  /** The exact entry version shown to the attester. */
  entryVersion: number;
  intentId: string;
  signature: string;
}

const attestBody = (i: AttestInput) => ({
  entry_version: i.entryVersion,
  intent_id: i.intentId,
  signature: i.signature,
});

/** Learner attestation of their own entry version (STUDENT door). */
export const attestLogbookEntryAsLearner = (i: AttestInput) =>
  post<LogAttestation>(`/tvet/logbook/${i.entryId}/attest`, attestBody(i));

/** Supervisor-of-record attestation of the exact entry version. */
export const attestLogbookEntryAsSupervisor = (i: AttestInput) =>
  post<LogAttestation>(`/tvet/logbook/${i.entryId}/attest-supervisor`, attestBody(i));

// ---------------------------------------------------------------- disputes

export interface DisputeInput {
  entryId: string;
  entryVersion: number;
  intentId: string;
  reason: string;
}

export const raiseLogbookDispute = (i: DisputeInput) =>
  post<LogDispute>(`/tvet/logbook/${i.entryId}/dispute`, {
    entry_version: i.entryVersion,
    intent_id: i.intentId,
    reason: i.reason,
  });

export interface ResolveDisputeInput {
  disputeId: string;
  intentId: string;
  outcome: 'upheld' | 'dismissed';
  reason: string;
}

/** A human decision; a dispute is never resolved by elapsed time. */
export const resolveLogbookDispute = (i: ResolveDisputeInput) =>
  post<unknown>(`/tvet/logbook-disputes/${i.disputeId}/resolve`, {
    intent_id: i.intentId,
    outcome: i.outcome,
    reason: i.reason,
  });

// ---------------------------------------------------------------- learner edits

export interface CorrectInput {
  entryId: string;
  entryVersion: number;
  intentId: string;
  entry_date: string;
  activities_description: string;
  skills_learned?: string;
  hours_worked?: number;
  week_number?: number;
}

/** Learner door: appends a superseding entry; the prior version and its attribution remain. */
export const correctLogbookEntry = ({ entryId, entryVersion, intentId, ...rest }: CorrectInput) =>
  post<LogbookHistoryRow>(`/tvet/logbook/${entryId}/correct`, {
    entry_version: entryVersion,
    intent_id: intentId,
    ...rest,
  });

export interface EvidenceInput {
  entryId: string;
  entryVersion: number;
  intentId: string;
  purpose: 'timestamped_photo' | 'document';
  storagePath: string;
}

/** Learner door: binds an upload-intent path; the item stays quarantined until released. */
export const attachLogbookEvidence = (i: EvidenceInput) =>
  post<SupervisorEvidenceItem>(`/tvet/logbook/${i.entryId}/evidence`, {
    entry_version: i.entryVersion,
    intent_id: i.intentId,
    purpose: i.purpose,
    storage_path: i.storagePath,
  });

// ---------------------------------------------------------------- recovery cases

export interface OpenCaseInput {
  placementId: string;
  intentId: string;
  kind: PlacementCaseKind;
  /** The placement version the operator read. */
  baseVersion: number;
  ownerId: string;
  reason: string;
  subjectId?: string | null;
  declaredUnsyncedCount?: number | null;
}

export const openPlacementCase = (i: OpenCaseInput) =>
  post<PlacementCase>(`/tvet/attachments/${i.placementId}/cases`, {
    intent_id: i.intentId,
    kind: i.kind,
    base_version: i.baseVersion,
    owner_id: i.ownerId,
    reason: i.reason,
    subject_id: i.subjectId ?? null,
    declared_unsynced_count: i.declaredUnsyncedCount ?? null,
  });

export interface RouteCaseInput {
  caseId: string;
  intentId: string;
  baseCaseVersion: number;
  route: PlacementCaseRoute;
  reason: string;
  outcomeId?: string | null;
  close?: boolean;
}

export const routePlacementCase = (i: RouteCaseInput) =>
  post<PlacementCaseRouteRecord>(`/tvet/placement-cases/${i.caseId}/routes`, {
    intent_id: i.intentId,
    base_case_version: i.baseCaseVersion,
    route: i.route,
    reason: i.reason,
    outcome_id: i.outcomeId ?? null,
    ...(i.route === 'review' ? { close: i.close === true } : {}),
  });
