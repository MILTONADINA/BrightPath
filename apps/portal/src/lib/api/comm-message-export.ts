/**
 * features/feature-52 FR-004 message export (P5-38): client of
 * backend/src/communication/message-export/. The server decides every call by
 * the stored communication.message.export grant at the named school.
 */
import { backendApi } from './backendApi';
import type { DeskPage } from './comm-dispatch-desk';

const BASE = '/communication/message-exports';

export interface ExportAudience {
  id: string;
  purpose: string;
  conversation_title: string | null;
}
export interface MessageExport {
  id: string;
  audience_ref: string;
  reason: string;
  state: string;
  version: number;
  mine: boolean;
  created_at: string;
  message_count: number | null;
  expires_at: string | null;
}
export interface ExportContent {
  completeness: string;
  total: number;
  next_cursor: string | null;
  items: { id: string; written_at: string | null; content: string; withheld: boolean }[];
}

const paged = (school: string, cursor: string | null) => ({
  params: { organization_id: school, limit: 25, ...(cursor ? { cursor } : {}) },
});

export async function fetchExportAudiences(school: string, cursor: string | null) {
  const { data } = await backendApi.get<DeskPage<ExportAudience>>(`${BASE}/audiences`, paged(school, cursor));
  return data;
}
export async function fetchMessageExports(school: string, cursor: string | null) {
  const { data } = await backendApi.get<DeskPage<MessageExport>>(BASE, paged(school, cursor));
  return data;
}
export async function requestMessageExport(input: {
  organization_id: string;
  audience_ref: string;
  reason: string;
  intent_id: string;
}) {
  const { data } = await backendApi.post<MessageExport>(BASE, input, {
    headers: { 'Idempotency-Key': input.intent_id },
  });
  return data;
}
export async function approveMessageExport(id: string, school: string, version: number) {
  const { data } = await backendApi.post<MessageExport>(`${BASE}/${encodeURIComponent(id)}/approve`, {
    organization_id: school,
    version,
  });
  return data;
}
export async function fetchExportContent(id: string, school: string, cursor: string | null) {
  const { data } = await backendApi.get<ExportContent>(
    `${BASE}/${encodeURIComponent(id)}/content`,
    paged(school, cursor),
  );
  return data;
}

const CODES: Record<string, string> = {
  COMM_EXPORT_CUSTODY_UNDECIDED:
    'Exports are not switched on: where they are kept and for how long is not decided. Nothing was exported.',
  COMM_VERSION_CONFLICT: 'The request changed after you read it. Read it again.',
  COMM_INTENT_REUSED: 'This request was already used for something else.',
};

export function exportErrorText(error: unknown): string {
  const data = (error as { response?: { data?: { code?: string; error?: { code?: string } } } })
    ?.response?.data;
  return CODES[data?.error?.code ?? data?.code ?? ''] ?? 'That did not complete. Try again.';
}
