// BPB-ALUMNI-EVENT-MODEL (feature 46) staff client. Bodies mirror
// backend/src/alumni/dto/alumni-event-model.dto.ts exactly (forbidNonWhitelisted):
// never `audience`, `meeting_url`, `password`, `paid`, event `capacity`,
// `location`, `event_date`, `timezone`, `provider_session_ref` or `guest_count`.
// The server derives timezone and audience; virtual sessions are off (O-46-1).
// Effectful calls send one UUID as both `Idempotency-Key` and body `intent_id`;
// a retry of the same intent reuses it, so a lost response replays, never duplicates.

import { backendApi } from './backendApi';

export type AlumniEventState = 'DRAFT' | 'PUBLISHED' | 'SUPERSEDED' | string;

/** One `alumni_event_versions` row as the server returns it. */
export interface AlumniEventVersion {
  id: string;
  event_id: string;
  version: number;
  title: string;
  event_type: string;
  description: string | null;
  /** School-local `YYYY-MM-DD` or `YYYY-MM-DDTHH:mm`. */
  local_start: string | null;
  local_end: string | null;
  /** IANA zone the server copied from the tenant; null when unset. */
  timezone: string | null;
  timezone_calendar_version: string | null;
  start_utc: string | null;
  end_utc: string | null;
  location_ref_id: string | null;
  policy_version_id: string | null;
  fee_obligation_ref: string | null;
  provider_session_ref: string | null;
  audience_rule_version: string | null;
  state: AlumniEventState;
  published_at: string | null;
}

export interface AlumniEventView {
  event_id: string;
  organization_id: string | null;
  state: AlumniEventState | null;
  current_version: number | null;
  published_version: number | null;
  version: AlumniEventVersion | null;
}

export interface AlumniEventListItem {
  id: string;
  organization_id: string | null;
  model_state: AlumniEventState | null;
  current_version: number | null;
  published_version: number | null;
  event_name: string;
  /** `@db.Date`: the school-local start date, serialised as UTC midnight. */
  event_date: string | null;
}

export interface AlumniEventPage {
  items: AlumniEventListItem[];
  next_cursor: string | null;
}

/** Fields shared by a draft and a new version (AlumniEventFieldsDto). */
export interface AlumniEventFieldsInput {
  description?: string;
  local_start?: string;
  local_end?: string;
  location_ref_id?: string;
  policy_version_id?: string;
  fee_obligation_ref?: string;
}

/** AlumniEventCreateDto minus intent_id. */
export interface AlumniEventDraftInput extends AlumniEventFieldsInput {
  organization_id: string;
  title: string;
  event_type: string;
}

/** AlumniEventUpdateDto minus intent_id (CAS on expected_version). */
export interface AlumniEventVersionInput extends AlumniEventFieldsInput {
  expected_version: number;
  title?: string;
  event_type?: string;
}

export interface AlumniEventPageParams {
  /** 1..100, default 25 (AlumniEventPageQueryDto). */
  limit?: number;
  cursor?: string;
  from_local_date?: string;
  to_local_date?: string;
}

/** AlumniEventLocationValidateDto minus intent_id. External is refused (O-46-1). */
export interface AlumniEventLocationInput {
  organization_id: string;
  kind: 'SCHOOL_VENUE';
  venue_ref: string;
}

export interface AlumniEventLocationRef {
  location_ref_id: string;
  kind: string;
}

/** AlumniEventPolicyValuesDto minus intent_id: every value school-supplied. */
export interface AlumniEventPolicyValues {
  capacity: number;
  /** Instant with offset (ISO 8601). */
  window_start: string;
  window_end: string;
  waitlist_enabled: boolean;
  /** Holds are refused until a durable expiry job exists: always 0. */
  hold_minutes: 0;
}

export interface AlumniEventPolicyCreateInput extends AlumniEventPolicyValues {
  organization_id: string;
}

export interface AlumniEventPolicyVersionInput extends AlumniEventPolicyValues {
  expected_version: number;
}

export interface AlumniEventPolicyView {
  policy_version_id: string;
  policy_id: string;
  version: number;
  organization_id: string;
  capacity: number;
  window_start: string;
  window_end: string;
  waitlist_enabled: boolean;
  hold_minutes: number;
}

export const ALUMNI_EVENT_PAGE_DEFAULT = 25;
export const ALUMNI_EVENT_PAGE_MAX = 100;

export function newAlumniEventIntentId(): string {
  return crypto.randomUUID();
}

/** Drop undefined/null and blank optional strings so no empty value reaches the DTO. */
function compact(input: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined || value === null) continue;
    if (typeof value === 'string' && value.trim() === '') continue;
    out[key] = value;
  }
  return out;
}

function fieldsBody(input: AlumniEventFieldsInput & { title?: string; event_type?: string }) {
  return compact({
    title: input.title,
    event_type: input.event_type,
    description: input.description,
    local_start: input.local_start,
    local_end: input.local_end,
    location_ref_id: input.location_ref_id,
    policy_version_id: input.policy_version_id,
    fee_obligation_ref: input.fee_obligation_ref,
  });
}

function intentHeaders(intentId: string) {
  return { headers: { 'Idempotency-Key': intentId } };
}

/** POST /alumni/events: a DRAFT version 1 (alumni.event.create). */
export async function createAlumniEventDraft(
  input: AlumniEventDraftInput,
  intentId: string,
): Promise<AlumniEventView> {
  const body = { organization_id: input.organization_id, ...fieldsBody(input), intent_id: intentId };
  const { data } = await backendApi.post<AlumniEventView>('/alumni/events', body, intentHeaders(intentId));
  return data;
}

/** PATCH /alumni/events/:id: appends a version; 409 when expected_version is stale. */
export async function versionAlumniEvent(
  eventId: string,
  input: AlumniEventVersionInput,
  intentId: string,
): Promise<AlumniEventView> {
  const body = { expected_version: input.expected_version, ...fieldsBody(input), intent_id: intentId };
  const { data } = await backendApi.patch<AlumniEventView>(
    `/alumni/events/${encodeURIComponent(eventId)}`,
    body,
    intentHeaders(intentId),
  );
  return data;
}

/** POST /alumni/events/:id/versions/:v/publish: publishes exactly version `v`. */
export async function publishAlumniEventVersion(
  eventId: string,
  version: number,
  intentId: string,
): Promise<AlumniEventView> {
  const { data } = await backendApi.post<AlumniEventView>(
    `/alumni/events/${encodeURIComponent(eventId)}/versions/${version}/publish`,
    { intent_id: intentId },
    intentHeaders(intentId),
  );
  return data;
}

/** GET /alumni/events: one keyset page (limit clamped to 1..100, default 25). */
export async function fetchAlumniEventPage(
  params: AlumniEventPageParams = {},
): Promise<AlumniEventPage> {
  const limit = Math.min(
    Math.max(Math.trunc(params.limit ?? ALUMNI_EVENT_PAGE_DEFAULT), 1),
    ALUMNI_EVENT_PAGE_MAX,
  );
  const { data } = await backendApi.get<AlumniEventPage>('/alumni/events', {
    params: compact({
      limit,
      cursor: params.cursor,
      from_local_date: params.from_local_date,
      to_local_date: params.to_local_date,
    }),
  });
  return {
    items: Array.isArray(data?.items) ? data.items : [],
    next_cursor: data?.next_cursor ?? null,
  };
}

/** GET /alumni/events/:id: the event with its current version. */
export async function fetchAlumniEvent(eventId: string): Promise<AlumniEventView> {
  const { data } = await backendApi.get<AlumniEventView>(
    `/alumni/events/${encodeURIComponent(eventId)}`,
  );
  return data;
}

/** POST /alumni/event-locations/validate: a school venue into a location_ref_id. */
export async function validateAlumniEventLocation(
  input: AlumniEventLocationInput,
  intentId: string,
): Promise<AlumniEventLocationRef> {
  const body = {
    organization_id: input.organization_id,
    kind: 'SCHOOL_VENUE' as const,
    venue_ref: input.venue_ref,
    intent_id: intentId,
  };
  const { data } = await backendApi.post<AlumniEventLocationRef>(
    '/alumni/event-locations/validate',
    body,
    intentHeaders(intentId),
  );
  return data;
}

function policyValues(input: AlumniEventPolicyValues) {
  return {
    capacity: input.capacity,
    window_start: input.window_start,
    window_end: input.window_end,
    waitlist_enabled: input.waitlist_enabled,
    hold_minutes: 0 as const,
  };
}

/** POST /alumni/registration-policies (alumni.event.policy.manage). */
export async function createAlumniEventPolicy(
  input: AlumniEventPolicyCreateInput,
  intentId: string,
): Promise<AlumniEventPolicyView> {
  const body = { organization_id: input.organization_id, ...policyValues(input), intent_id: intentId };
  const { data } = await backendApi.post<AlumniEventPolicyView>(
    '/alumni/registration-policies',
    body,
    intentHeaders(intentId),
  );
  return data;
}

/** POST /alumni/registration-policies/:id/versions: CAS on expected_version. */
export async function versionAlumniEventPolicy(
  policyId: string,
  input: AlumniEventPolicyVersionInput,
  intentId: string,
): Promise<AlumniEventPolicyView> {
  const body = { expected_version: input.expected_version, ...policyValues(input), intent_id: intentId };
  const { data } = await backendApi.post<AlumniEventPolicyView>(
    `/alumni/registration-policies/${encodeURIComponent(policyId)}/versions`,
    body,
    intentHeaders(intentId),
  );
  return data;
}
