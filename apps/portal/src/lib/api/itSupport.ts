/**
 * Feature 20 — ICT support API client (portal projection).
 *
 * The portal reaches NestJS only, through the same-origin `/api` BFF
 * (`backendApi`); there is no Supabase access here. Tenant, school and actor
 * are derived by the server from the verified principal and are never sent.
 *
 * FR-006: every write carries the `Idempotency-Key` header and the same value
 * as body `intent_id`; the caller supplies one id per user intent and reuses it
 * for an online retry after a lost response. Nothing here caches or queues.
 */
import { backendApi } from './backendApi';
import { unwrapPage, type PageResponse } from './pagination';
import { ictWriteConfig, newIctIntentId } from '@/components/ict-support/ict-intent';
import {
  ICT_LIMITS,
  ICT_TICKET_CATEGORIES,
  type IctCustodyEvent,
  type IctDevice,
  type IctDeviceCustodyInput,
  type IctDeviceRegisterInput,
  type IctIntegrationChange,
  type IctIntegrationProposeInput,
  type IctIntegrationReviewInput,
  type IctPage,
  type IctRedactionNotice,
  type IctServiceRecord,
  type IctStats,
  type IctTicket,
  type IctTicketAssignInput,
  type IctTicketCategory,
  type IctTicketCreateInput,
  type IctTicketPriority,
  type IctTicketStatusInput,
  type IctWriteResult,
} from '@/components/ict-support/ict-types';

export * from '@/components/ict-support/ict-types';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function toPage<T>(response: PageResponse<T[]>): IctPage<T> {
  const { data, meta } = unwrapPage<T[]>(response);
  return {
    rows: Array.isArray(data) ? data : [],
    nextCursor: meta?.nextCursor ?? null,
    hasMore: meta?.hasMore === true && !!meta?.nextCursor,
  };
}

function readRedaction(source: unknown): IctRedactionNotice | null {
  if (!isRecord(source)) return null;
  const notices = Array.isArray(source.notices) ? source.notices : [];
  const notice = notices.find((n) => isRecord(n) && n.code === 'ICT.CONTENT.REDACTED');
  if (!isRecord(notice)) return null;
  return {
    message: typeof notice.message === 'string' ? notice.message : 'Some content was removed before saving.',
    removed: Array.isArray(notice.removed) ? notice.removed.filter((f): f is string => typeof f === 'string') : [],
  };
}

/**
 * Mutation envelopes: tickets answer `{ ticket, notices, replayed }`, devices
 * `{ device, custody_event, replayed }`; other writes return the record.
 */
function toWriteResult<T>(response: { data: unknown }, recordKey: 'ticket' | 'device' | null): IctWriteResult<T> {
  const body = response.data;
  const record = recordKey && isRecord(body) && recordKey in body ? body[recordKey] : body;
  return {
    record: record as T,
    redaction: readRedaction(body),
    replayed: isRecord(body) && body.replayed === true,
  };
}

function pageParams(after: string | null | undefined) {
  return { params: { limit: ICT_LIMITS.pageSize, ...(after ? { after } : {}) } };
}

const enc = encodeURIComponent;

function post<T>(path: string, body: object, intentId: string) {
  return backendApi.post<T>(path, { ...body, intent_id: intentId }, ictWriteConfig(intentId));
}

function patch<T>(path: string, body: object, intentId: string) {
  return backendApi.patch<T>(path, { ...body, intent_id: intentId }, ictWriteConfig(intentId));
}

// ── Reads ──────────────────────────────────────────────────────────────────
/** Operation capabilities for the verified principal; presentation only. */
export async function fetchIctCapabilities(): Promise<string[]> {
  const { data } = await backendApi.get<{ capabilities?: unknown }>('/it-support/capabilities');
  const list = isRecord(data) && Array.isArray(data.capabilities) ? data.capabilities : [];
  return list.filter((c): c is string => typeof c === 'string');
}

/** Counts computed server-side over the full scoped set (never a capped page). */
export async function fetchITStats(_tenantId?: string): Promise<IctStats> {
  const { data } = await backendApi.get<IctStats>('/it-support/stats');
  return data;
}

export async function fetchIctTicketsPage(after?: string | null): Promise<IctPage<IctTicket>> {
  return toPage(await backendApi.get('/it-support/tickets', pageParams(after)));
}

export async function fetchIctTicket(ticketId: string): Promise<IctTicket> {
  const { data } = await backendApi.get<IctTicket>(`/it-support/tickets/${enc(ticketId)}`);
  return data;
}

export async function fetchIctDevicesPage(after?: string | null): Promise<IctPage<IctDevice>> {
  return toPage(await backendApi.get('/it-support/devices', pageParams(after)));
}

export async function fetchIctCustodyPage(deviceId: string, after?: string | null): Promise<IctPage<IctCustodyEvent>> {
  return toPage(await backendApi.get(`/it-support/devices/${enc(deviceId)}/custody-events`, pageParams(after)));
}

export async function fetchIctServicesPage(after?: string | null): Promise<IctPage<IctServiceRecord>> {
  return toPage(await backendApi.get('/it-support/services', pageParams(after)));
}

export async function fetchIctIntegrationChangesPage(after?: string | null): Promise<IctPage<IctIntegrationChange>> {
  return toPage(await backendApi.get('/it-support/integration-changes', pageParams(after)));
}

// ── Writes (one intent id per user intent; header + body) ──────────────────
export async function createIctTicket(input: IctTicketCreateInput, intentId: string): Promise<IctWriteResult<IctTicket>> {
  return toWriteResult<IctTicket>(await post('/it-support/tickets', input, intentId), 'ticket');
}

export async function assignIctTicket(ticketId: string, input: IctTicketAssignInput, intentId: string): Promise<IctWriteResult<IctTicket>> {
  return toWriteResult<IctTicket>(await post(`/it-support/tickets/${enc(ticketId)}/assignment`, input, intentId), 'ticket');
}

export async function changeIctTicketStatus(ticketId: string, input: IctTicketStatusInput, intentId: string): Promise<IctWriteResult<IctTicket>> {
  return toWriteResult<IctTicket>(await patch(`/it-support/tickets/${enc(ticketId)}`, input, intentId), 'ticket');
}

export async function registerIctDevice(input: IctDeviceRegisterInput, intentId: string): Promise<IctWriteResult<IctDevice>> {
  return toWriteResult<IctDevice>(await post('/it-support/devices', input, intentId), 'device');
}

export async function correctIctDeviceCustody(deviceId: string, input: IctDeviceCustodyInput, intentId: string): Promise<IctWriteResult<IctDevice>> {
  return toWriteResult<IctDevice>(await patch(`/it-support/devices/${enc(deviceId)}`, input, intentId), 'device');
}

export async function proposeIctIntegrationChange(input: IctIntegrationProposeInput, intentId: string): Promise<IctIntegrationChange> {
  return (await post<IctIntegrationChange>('/it-support/integration-changes', input, intentId)).data;
}

export async function reviewIctIntegrationChange(changeId: string, input: IctIntegrationReviewInput, intentId: string): Promise<IctIntegrationChange> {
  return (await post<IctIntegrationChange>(`/it-support/integration-changes/${enc(changeId)}/review`, input, intentId)).data;
}

// No apply call: O-20-1 decided that no product route configures a provider,
// so the portal has no path to `POST /it-support/integration-changes/:id/apply`.

// ── Compatibility for the help FAB (components/common/HelpReportFAB.tsx) ───
/** @deprecated Use IctTicketCreateInput. Kept for HelpReportFAB's call shape. */
export interface CreateITTicketInput {
  title: string;
  description?: string;
  category: string;
  priority: IctTicketPriority;
}

/**
 * One FAB submit is one user intent: a fresh intent id per call. The FAB's
 * free-form category is narrowed to the closed vocabulary (`other` if unknown).
 */
export async function createITTicket(_tenantId: string, input: CreateITTicketInput): Promise<IctTicket> {
  const category = (ICT_TICKET_CATEGORIES as readonly string[]).includes(input.category)
    ? (input.category as IctTicketCategory)
    : 'other';
  const { record } = await createIctTicket({
    title: input.title.slice(0, ICT_LIMITS.titleMax),
    description: input.description?.slice(0, ICT_LIMITS.descriptionMax),
    category,
    priority: input.priority,
  }, newIctIntentId());
  return record;
}

export type ITTicket = IctTicket;
export type ITDevice = IctDevice;
export type ITStats = IctStats;
