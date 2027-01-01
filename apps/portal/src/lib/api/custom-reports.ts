import { backendApi } from '@/lib/api/backend-api-client';

export interface ReportFieldChoice {
  key: string;
  dataset: string;
  label: string;
}
export interface SavedReport {
  id: string;
  name: string;
  dataset: string;
  fields: string[];
  status_filter: string | null;
}
export interface ReportResult {
  columns: string[];
  rows: { id: string; values: string[] }[];
  next_cursor: string | null;
}
export interface NewReport {
  name: string;
  dataset: string;
  fields: string[];
  status_filter?: string;
}

const BASE = '/school-custom-reports';

export async function fetchReportFields(): Promise<ReportFieldChoice[]> {
  const { data } = await backendApi.get<{ items: ReportFieldChoice[] }>(`${BASE}/fields`);
  return data.items;
}

export async function fetchSavedReports(
  cursor?: string
): Promise<{ items: SavedReport[]; next_cursor: string | null }> {
  const { data } = await backendApi.get<{ items: SavedReport[]; next_cursor: string | null }>(
    BASE,
    { params: { limit: 50, ...(cursor ? { cursor } : {}) } }
  );
  return data;
}

export async function saveReport(intentId: string, report: NewReport): Promise<void> {
  await backendApi.post(
    BASE,
    { intent_id: intentId, ...report },
    { headers: { 'Idempotency-Key': intentId } }
  );
}

export async function runReport(id: string, cursor?: string): Promise<ReportResult> {
  const { data } = await backendApi.post<ReportResult>(`${BASE}/${encodeURIComponent(id)}/runs`, {
    limit: 50,
    ...(cursor ? { cursor } : {}),
  });
  return data;
}
