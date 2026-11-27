/**
 * Clinical API (Feature 07). Calls the NestJS backend only, through the
 * portal backend client; never Supabase directly (CLAUDE.md rule 3).
 *
 * Paths are relative to the global `/api/v1` prefix and follow the spec's API
 * Requirements. Every mutation sends a body `intent_id` and the same value as
 * `Idempotency-Key`. Nothing is cached or written to device storage here.
 */

import { backendApi } from '@/lib/api/backendApi';
import { clinicalMutationHeaders } from './clinical-intent';
import {
  CLINICAL_PAGE_LIMIT_DEFAULT,
  CLINICAL_PAGE_LIMIT_MAX,
  type ClinicalCursorPage,
  type ClinicalEncounter,
  type ClinicalMedicationAdministration,
  type ClinicalMedicationOrder,
  type CorrectEncounterInput,
  type RecordAdministrationInput,
  type RecordEncounterInput,
  type RecordMedicationOrderInput,
} from './clinical-types';

export interface ClinicalListParams {
  cursor?: string | null;
  limit?: number;
}

/** Clamp a page size into the spec's bound (1..100, default 25). */
export function clinicalPageLimit(limit?: number): number {
  if (limit === undefined || !Number.isFinite(limit)) return CLINICAL_PAGE_LIMIT_DEFAULT;
  return Math.min(CLINICAL_PAGE_LIMIT_MAX, Math.max(1, Math.trunc(limit)));
}

function listQuery(params: ClinicalListParams): Record<string, string | number> {
  const query: Record<string, string | number> = { limit: clinicalPageLimit(params.limit) };
  if (params.cursor) query.cursor = params.cursor;
  return query;
}

/** Normalise a cursor page; anything else is an empty, final page. */
export function toCursorPage<T>(data: unknown): ClinicalCursorPage<T> {
  if (typeof data !== 'object' || data === null) return { items: [], next_cursor: null };
  const record = data as { items?: unknown; next_cursor?: unknown };
  const items = Array.isArray(record.items) ? (record.items as T[]) : [];
  const next = typeof record.next_cursor === 'string' && record.next_cursor !== ''
    ? record.next_cursor
    : null;
  return { items: items.slice(0, CLINICAL_PAGE_LIMIT_MAX), next_cursor: next };
}

const encodeId = (id: string) => encodeURIComponent(id);

// ============= ENCOUNTERS (US-07.2) =============

export async function listClinicalEncounters(
  params: ClinicalListParams = {},
): Promise<ClinicalCursorPage<ClinicalEncounter>> {
  const { data } = await backendApi.get<unknown>('/clinical/encounters', {
    params: listQuery(params),
  });
  return toCursorPage<ClinicalEncounter>(data);
}

export async function getClinicalEncounter(id: string): Promise<ClinicalEncounter> {
  const { data } = await backendApi.get<ClinicalEncounter>(
    `/clinical/encounters/${encodeId(id)}`,
  );
  return data;
}

export async function recordClinicalEncounter(
  input: RecordEncounterInput,
  intentId: string,
): Promise<ClinicalEncounter> {
  const { data } = await backendApi.post<ClinicalEncounter>(
    '/clinical/encounters',
    { ...input, intent_id: intentId },
    { headers: clinicalMutationHeaders(intentId) },
  );
  return data;
}

export async function correctClinicalEncounter(
  id: string,
  input: CorrectEncounterInput,
  intentId: string,
): Promise<ClinicalEncounter> {
  const { data } = await backendApi.post<ClinicalEncounter>(
    `/clinical/encounters/${encodeId(id)}/corrections`,
    { ...input, intent_id: intentId },
    { headers: clinicalMutationHeaders(intentId) },
  );
  return data;
}

// ============= MEDICATION ORDERS (US-07.3) =============

export async function listClinicalMedicationOrders(
  params: ClinicalListParams = {},
): Promise<ClinicalCursorPage<ClinicalMedicationOrder>> {
  const { data } = await backendApi.get<unknown>('/clinical/medication-orders', {
    params: listQuery(params),
  });
  return toCursorPage<ClinicalMedicationOrder>(data);
}

export async function getClinicalMedicationOrder(id: string): Promise<ClinicalMedicationOrder> {
  const { data } = await backendApi.get<ClinicalMedicationOrder>(
    `/clinical/medication-orders/${encodeId(id)}`,
  );
  return data;
}

export async function recordClinicalMedicationOrder(
  input: RecordMedicationOrderInput,
  intentId: string,
): Promise<ClinicalMedicationOrder> {
  const { data } = await backendApi.post<ClinicalMedicationOrder>(
    '/clinical/medication-orders',
    { ...input, intent_id: intentId },
    { headers: clinicalMutationHeaders(intentId) },
  );
  return data;
}

// ============= MEDICATION ADMINISTRATION (US-07.4) =============

export async function recordClinicalAdministration(
  orderId: string,
  input: RecordAdministrationInput,
  intentId: string,
): Promise<ClinicalMedicationAdministration> {
  const { data } = await backendApi.post<ClinicalMedicationAdministration>(
    `/clinical/medication-orders/${encodeId(orderId)}/administrations`,
    { ...input, intent_id: intentId },
    { headers: clinicalMutationHeaders(intentId) },
  );
  return data;
}
