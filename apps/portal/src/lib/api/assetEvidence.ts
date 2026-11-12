/**
 * Feature 59 FR-004/FR-005 API client: acquisition records and versioned
 * condition/location.
 *
 * Every call goes through the NestJS backend (`backendApi`), never Supabase.
 * Money is an exact decimal string with its own currency (null currency means
 * unknown; it is never defaulted). Evidence is a private file id only: the
 * portal never builds or receives a URL for it. The append call sends a stable
 * `intent_id` in the body and the same value as the `Idempotency-Key` header.
 */
import { backendApi } from './backendApi';
import type { Page, PageQuery } from './assetStockModel';

export interface AcquisitionRecord {
  id: string;
  asset_id: string;
  organization_id: string;
  acquisition_ref: string | null;
  acquired_on: string | null;
  supplier: string | null;
  purchase: { amount: string | null; currency: string | null };
  warranty_expiry: string | null;
  evidence: { file_id: string } | null;
  source: 'REGISTRATION' | 'BACKFILL';
  created_by: string | null;
  created_at: string;
}
export interface AcquisitionPage extends Page<AcquisitionRecord> {
  asset_id: string;
}

export interface ConditionVersion {
  id: string;
  version_no: number;
  base_version: number | null;
  event_type: 'OPENING' | 'CHANGED';
  condition: string | null;
  location: string | null;
  reason: string | null;
  organization_id: string;
  created_by: string | null;
  created_at: string;
}
export interface ConditionHistory extends Page<ConditionVersion> {
  asset_id: string;
  current_version: number;
}
export interface ConditionRecord extends ConditionVersion {
  replayed: boolean;
}

export interface ConditionEventInput {
  intent_id: string;
  baseVersion: number;
  condition?: string;
  location?: string;
  reason?: string;
}

export const CONDITION_STALE = 'ASSET.CONDITION.STALE';

export async function fetchAcquisitions(assetId: string, query: PageQuery = {}) {
  const { data } = await backendApi.get<AcquisitionPage>(`/assets/${assetId}/acquisitions`, {
    params: query,
  });
  return data;
}

export async function fetchConditionHistory(assetId: string, query: PageQuery = {}) {
  const { data } = await backendApi.get<ConditionHistory>(`/assets/${assetId}/condition-history`, {
    params: query,
  });
  return data;
}

export async function appendConditionEvent(assetId: string, input: ConditionEventInput) {
  const { data } = await backendApi.post<ConditionRecord>(
    `/assets/${assetId}/condition-events`,
    input,
    { headers: { 'Idempotency-Key': input.intent_id } },
  );
  return data;
}
