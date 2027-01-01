/**
 * Feature 49 FR-019: receipts written by the server from the school's records.
 * Nothing here is typed by a person; every reference comes from a list the
 * server answers. Online only.
 */
import { unwrapEnvelope } from './academic-versions';
import { backendApi } from './backendApi';

export type ReceiptFamily = 'METRIC_VALUES' | 'GEOGRAPHY';
export type ReceiptReason = 'FIRST_RECORD' | 'CORRECTION' | 'REFRESH';

export interface EvidenceReceipt {
  id: string;
  family: ReceiptFamily;
  measure_name: string;
  reason_code: ReceiptReason;
  snapshot_at: string;
  data_digest: string;
  status: 'ENTERED' | 'VERIFIED' | 'SUBMITTED' | 'PUBLISHED';
  publication_state: 'AVAILABLE' | 'WITHHELD' | null;
}

export interface Measure {
  id: string;
  name: string;
  purpose: string | null;
}

export interface Page<T> {
  data: T[];
  next_cursor: string | null;
}

const BASE = '/alumni/outcomes/receipts';
const EVIDENCE_PATH: Record<ReceiptFamily, string> = {
  METRIC_VALUES: '/alumni/outcomes/evidence/metric-values',
  GEOGRAPHY: '/alumni/outcomes/evidence/geography',
};

const headers = (intentId: string) => ({ headers: { 'Idempotency-Key': intentId } });

async function page<T>(url: string, school: string, after?: string): Promise<Page<T>> {
  const { data } = await backendApi.get(url, {
    params: { organization_id: school, limit: 25, after },
  });
  return unwrapEnvelope<Page<T>>(data);
}

export const fetchReceipts = (school: string, after?: string) =>
  page<EvidenceReceipt>(BASE, school, after);

export const fetchMeasures = (school: string, after?: string) =>
  page<Measure>(`${BASE}/measures`, school, after);

export async function enterReceipt(
  body: {
    organization_id: string;
    family: ReceiptFamily;
    definition_id: string;
    reason_code: ReceiptReason;
  },
  intentId: string
): Promise<void> {
  await backendApi.post(BASE, { ...body, intent_id: intentId }, headers(intentId));
}

export async function verifyReceipt(
  school: string,
  receipt: EvidenceReceipt,
  intentId: string
): Promise<void> {
  await backendApi.post(
    `${BASE}/${encodeURIComponent(receipt.id)}/verify`,
    { organization_id: school, intent_id: intentId, reviewed_digest: receipt.data_digest },
    headers(intentId)
  );
}

export async function submitReceipt(
  school: string,
  receipt: EvidenceReceipt,
  intentId: string
): Promise<void> {
  await backendApi.post(
    EVIDENCE_PATH[receipt.family],
    { organization_id: school, intent_id: intentId, receipt_id: receipt.id },
    headers(intentId)
  );
}

export async function publishReceipt(
  school: string,
  receipt: EvidenceReceipt,
  intentId: string
): Promise<void> {
  await backendApi.post(
    `${EVIDENCE_PATH[receipt.family]}/${encodeURIComponent(receipt.id)}/publish`,
    { organization_id: school, intent_id: intentId, reviewed_digest: receipt.data_digest },
    headers(intentId)
  );
}
