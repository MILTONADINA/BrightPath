/**
 * Platform API — custom report definitions about one school (feature 52
 * FR-022 to FR-025).
 */

import { backendApi } from '../backendApi';

export interface ReportDefinition {
  id: string;
  name: string;
  description?: string;
  query_type: string;
  parameters: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface CustomReportResult {
  columns: string[];
  rows: Record<string, string | null>[];
  next_cursor: string | null;
}

interface WireReport {
  id: string;
  tenant_id: string;
  name: string;
  description: string;
  data_source: string;
  columns: string[];
  created_at: string;
}

const PAGE_SIZE = 100;
const MAX_PAGES = 20;

const definitionOf = (row: WireReport): ReportDefinition => ({
  id: row.id,
  name: row.name,
  description: row.description,
  query_type: row.data_source,
  parameters: { tenant_id: row.tenant_id, columns: row.columns },
  created_at: row.created_at,
  updated_at: row.created_at,
});

/** Every definition; a set too large to read whole is a failure, never cut. */
export async function fetchCustomReports(): Promise<ReportDefinition[]> {
  const rows: WireReport[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const { data }: { data: { items: WireReport[]; next_cursor: string | null } } =
      await backendApi.get<{ items: WireReport[]; next_cursor: string | null }>(
        '/platform/custom-reports',
        { params: { limit: PAGE_SIZE, ...(cursor ? { cursor } : {}) } }
      );
    rows.push(...data.items);
    cursor = data.next_cursor;
    if (!cursor) return rows.map(definitionOf);
  }
  throw new Error('Too many custom reports to list.');
}

/** `parameters.intent_id` is the retry key: the same save never makes two. */
export async function saveCustomReport(report: ReportDefinition): Promise<ReportDefinition> {
  const { tenant_id, columns, intent_id } = report.parameters;
  const { data } = await backendApi.post<WireReport>('/platform/custom-reports', {
    tenant_id,
    name: report.name,
    description: report.description ?? '',
    data_source: report.query_type,
    columns,
    intent_id,
  });
  return definitionOf(data);
}

export async function deleteCustomReport(_reportId: string): Promise<void> {
  // No published operation deletes a definition; resolving would report a
  // deletion that did not happen.
  throw new Error('Deleting a custom report is not available. No published operation deletes a definition.');
}

export async function runCustomReport(reportId: string, cursor?: string): Promise<CustomReportResult> {
  const { data } = await backendApi.post<CustomReportResult>(
    `/platform/custom-reports/${reportId}/run`,
    undefined,
    { params: cursor ? { cursor } : {} }
  );
  return data;
}
