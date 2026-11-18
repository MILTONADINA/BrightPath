import { backendApi } from '@/lib/backend-api';
import {
  COHORT_EXPORT_LIST_DEFAULT,
  COHORT_EXPORT_LIST_MAX,
  type CohortExportJob,
  type CohortExportList,
  type CohortExportListQuery,
  type CohortExportPurpose,
  type CohortExportRequestBody,
  type CohortExportRetrieval,
} from './types';

/**
 * BPB-API-COHORT-EXPORT (feature 52) typed API module. Every call goes through the
 * NestJS backend (`/api/v1/exports`); nothing reaches Supabase. Effectful calls send
 * the same intent id as the `Idempotency-Key` header and the body `intent_id`; the
 * caller owns one id per user intent and reuses it on retry (see intent-key.ts).
 *
 * The retrieval grant (`retrieval_id`) is a short-lived bearer for one proxy read. It
 * is returned to the caller only, never logged, cached, persisted or put in a URL bar.
 */

const BASE = '/exports';

function idempotencyHeaders(intentId: string) {
  return { headers: { 'Idempotency-Key': intentId } };
}

/** Clamp a page size into the backend keyset bound (1..100, default 25). */
export function clampCohortExportLimit(limit: number | undefined): number {
  if (limit === undefined || !Number.isFinite(limit)) {
    return COHORT_EXPORT_LIST_DEFAULT;
  }
  return Math.min(Math.max(Math.trunc(limit), 1), COHORT_EXPORT_LIST_MAX);
}

/** Generate one intent id. One id per user intent; reused on retry. */
export function newCohortExportIntentId(): string {
  return globalThis.crypto.randomUUID();
}

export async function requestCohortExport(
  body: CohortExportRequestBody,
): Promise<CohortExportJob> {
  const { data } = await backendApi.post<CohortExportJob>(
    BASE,
    body,
    idempotencyHeaders(body.intent_id),
  );
  return data;
}

export async function listCohortExports(
  query: CohortExportListQuery = {},
): Promise<CohortExportList> {
  const params: Record<string, string | number> = {
    limit: clampCohortExportLimit(query.limit),
  };
  if (query.cursor) params.cursor = query.cursor;
  const { data } = await backendApi.get<CohortExportList>(BASE, { params });
  return data;
}

export async function getCohortExport(id: string): Promise<CohortExportJob> {
  const { data } = await backendApi.get<CohortExportJob>(
    `${BASE}/${encodeURIComponent(id)}`,
  );
  return data;
}

export async function cancelCohortExport(
  id: string,
  intentId: string,
): Promise<CohortExportJob> {
  const { data } = await backendApi.post<CohortExportJob>(
    `${BASE}/${encodeURIComponent(id)}/cancel`,
    { intent_id: intentId },
    idempotencyHeaders(intentId),
  );
  return data;
}

export async function revokeCohortExport(
  id: string,
  intentId: string,
): Promise<CohortExportJob> {
  const { data } = await backendApi.post<CohortExportJob>(
    `${BASE}/${encodeURIComponent(id)}/revoke`,
    { intent_id: intentId },
    idempotencyHeaders(intentId),
  );
  return data;
}

export async function createCohortExportRetrieval(
  id: string,
  purpose: CohortExportPurpose,
  intentId: string,
  expectedDigest?: string,
): Promise<CohortExportRetrieval> {
  const body: Record<string, string> = { intent_id: intentId, purpose };
  if (expectedDigest) body.expected_digest = expectedDigest;
  const { data } = await backendApi.post<CohortExportRetrieval>(
    `${BASE}/${encodeURIComponent(id)}/retrievals`,
    body,
    idempotencyHeaders(intentId),
  );
  return data;
}

/** One proxy chunk read. The backend re-authorizes before every chunk boundary. */
export async function readCohortExportChunk(
  id: string,
  retrievalId: string,
  chunk: number,
): Promise<{ bytes: ArrayBuffer; last: boolean | null }> {
  const response = await backendApi.get<ArrayBuffer>(
    `${BASE}/${encodeURIComponent(id)}/content`,
    {
      params: { retrieval_id: retrievalId, chunk },
      responseType: 'arraybuffer',
      headers: { 'Cache-Control': 'no-store' },
    },
  );
  const headers = response.headers as Record<string, unknown> & {
    get?: (name: string) => unknown;
  };
  const raw =
    typeof headers.get === 'function'
      ? headers.get('x-export-last-chunk')
      : headers['x-export-last-chunk'];
  // A missing boundary header is unknown, never "more to come" or "done": the
  // download helper fails closed on null instead of guessing.
  const last = raw === 'true' ? true : raw === 'false' ? false : null;
  return { bytes: response.data, last };
}
