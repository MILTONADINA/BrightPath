/**
 * Feature 80 FR-023: the calls of the release evidence records screen. The
 * routes ask a second factor of a platform operator, so this screen owns the
 * confirmation (the shared dialog confirms a school duty, which an operator
 * with no school cannot).
 */
import { backendApi } from '@/lib/api/backend-api-client';
import { withCorrelation, type Surface } from './security-posture-api';

export const RECORD_KINDS = ['SCAN', 'PROVENANCE', 'HEADERS', 'SBOM', 'DEPLOYMENT'] as const;
export type RecordKind = (typeof RECORD_KINDS)[number];
export const RECORD_RESULTS = ['PASS', 'FAIL'] as const;
export type RecordResult = (typeof RECORD_RESULTS)[number];

/** The step-up a platform operator can complete (no school). */
export const OPERATOR_STEP_UP = 'PLATFORM_TENANT_LIFECYCLE';
export const EVIDENCE_PAGE = 25;
export const RECORDS_KEY = ['security-posture', 'evidence-records'] as const;

export interface EvidenceRecord {
  id: string;
  release_manifest_digest: string | null;
  artifact_digest: string;
  surface: Surface;
  tree_hash: string;
  kind: RecordKind;
  result: RecordResult;
  population_count: number;
  captured_at: string;
  supersedes_id: string | null;
  superseded_by_id: string | null;
}

export interface PublishedRelease {
  release_manifest_digest: string;
  manifest_id: string;
  generation: number;
  artifact_digest: string;
}

export interface Page<T> {
  items: T[];
  next_cursor: string | null;
}

export interface RecordEvidenceBody {
  intent_id: string;
  release_manifest_digest: string;
  artifact_digest: string;
  surface: Surface;
  tree_hash: string;
  kind: RecordKind;
  result: RecordResult;
  population_count: number;
  supersedes_id?: string;
}

function readPage<T>(path: string, cursor: string | null): Promise<Page<T>> {
  return withCorrelation(async (headers) => {
    const response = await backendApi.get<Page<T>>(path, {
      headers,
      params: { limit: EVIDENCE_PAGE, ...(cursor ? { cursor } : {}) },
      ownSecondFactorStep: true,
    });
    return response.data;
  });
}

export const fetchEvidenceRecords = (cursor: string | null) =>
  readPage<EvidenceRecord>('/security/release-evidence/records', cursor);

export const fetchPublishedReleases = (cursor: string | null) =>
  readPage<PublishedRelease>('/security/release-evidence/releases', cursor);

/** Idempotency-Key equals intent_id, so a retry cannot add a second record. */
export function recordEvidence(body: RecordEvidenceBody): Promise<void> {
  return withCorrelation(async (headers) => {
    await backendApi.post('/security/release-evidence', body, {
      headers: { ...headers, 'Idempotency-Key': body.intent_id },
      ownSecondFactorStep: true,
    });
  });
}
