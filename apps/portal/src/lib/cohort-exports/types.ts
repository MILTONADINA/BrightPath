/**
 * BPB-API-COHORT-EXPORT (feature 52) wire types. They mirror the backend DTOs in
 * backend/src/export/dto/api-cohort-export.dto.ts and the totals envelope in
 * backend/src/export/cohort-totals.helper.ts field for field; nothing is invented here.
 * Replace with the generated client projection once openapi.json is regenerated.
 */

export const COHORT_EXPORT_PURPOSE_KEYS = [
  'DATA_SUBJECT_PORTABILITY',
  'ADMINISTRATIVE_REPORT',
  'REGULATOR_HANDOVER',
  'SUPPORT_EVIDENCE',
] as const;
export type CohortExportPurpose = (typeof COHORT_EXPORT_PURPOSE_KEYS)[number];

export const COHORT_EXPORT_STATES = [
  'REQUESTED',
  'SNAPSHOT_BOUND',
  'GENERATING',
  'VERIFIED',
  'READY',
  'PARTIAL',
  'FAILED',
  'EXPIRED',
  'REVOKED_FOR_FUTURE_ACCESS',
  'PURGED',
] as const;
export type CohortExportState = (typeof COHORT_EXPORT_STATES)[number];

/** Official-document refinement (backend officialDocumentStateFor). */
export type CohortExportDocumentState =
  | 'requested'
  | 'source_frozen'
  | 'generating'
  | 'verified'
  | 'issued';

export type CohortExportFormat = 'csv';

/** POST /exports body (CohortExportRequestDto). */
export interface CohortExportRequestBody {
  purpose: CohortExportPurpose;
  organization_id: string;
  filters: Record<string, string>;
  format: CohortExportFormat;
  locale: string;
  recipient_ids: string[];
  intent_id: string;
}

/** POST /exports/:id/cancel and /revoke body (CohortExportIntentDto). */
export interface CohortExportIntentBody {
  intent_id: string;
}

/** POST /exports/:id/retrievals body (CohortExportRetrievalRequestDto). */
export interface CohortExportRetrievalRequestBody {
  intent_id: string;
  purpose: CohortExportPurpose;
  expected_digest?: string;
}

/** GET /exports query (CohortExportListQueryDto). */
export interface CohortExportListQuery {
  limit?: number;
  cursor?: string;
}

export interface CohortExportTruncation {
  cohort_row_count: number;
  rendered_row_count: number;
  row_cap: number;
}

/** CohortExportJobDto. */
export interface CohortExportJob {
  id: string;
  purpose: CohortExportPurpose;
  catalogue_operation_id: string;
  state: CohortExportState;
  failure_reason: string | null;
  completeness: 'COMPLETE' | 'PARTIAL' | null;
  cohort_row_count: number | null;
  truncation_evidence: CohortExportTruncation | null;
  as_of: string | null;
  expires_at: string | null;
  state_age_seconds: number;
  document_state: string | null;
  irreversibility_notice_key: string;
}

/** CohortExportListDto: a LIVE list, so cohort_total is always null. */
export interface CohortExportList {
  items: CohortExportJob[];
  page_count: number;
  completeness: 'LIVE';
  cohort_total: null;
  scope_digest: string;
  next_cursor: string | null;
}

/** CohortExportRetrievalDto: a one-purpose proxy grant. Never persisted or logged. */
export interface CohortExportRetrieval {
  retrieval_id: string;
  grant_kind: 'PROXY';
  expires_at: string;
  artifact_digest: string;
  chunk_bytes: number;
  irreversibility_notice_key: string;
  irreversibility_notice: string;
}

/** One money amount labelled with its currency (cohort-totals.helper LabelledAmount). */
export interface LabelledAmount {
  label: 'PAGE_AMOUNT' | 'COHORT_TOTAL';
  currency: string;
  amount: string;
}

export type ListCompleteness = 'LIVE' | 'SNAPSHOT';

/** The labelled page vs cohort totals envelope (CohortTotalsEnvelope). */
export interface CohortTotalsEnvelope {
  page_count: number;
  completeness: ListCompleteness;
  cohort_total: number | null;
  as_of: string | null;
  scope_digest: string;
  page_amounts?: LabelledAmount[];
  cohort_amounts?: LabelledAmount[] | null;
  next_cursor: string | null;
}

/** Backend LIST_PAGE_MAX / LIST_PAGE_DEFAULT. */
export const COHORT_EXPORT_LIST_MAX = 100;
export const COHORT_EXPORT_LIST_DEFAULT = 25;
