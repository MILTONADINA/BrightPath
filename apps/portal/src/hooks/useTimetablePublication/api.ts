/**
 * Backend calls for feature 89 publication operations. Every call goes through
 * the canonical NestJS client (CLAUDE.md rule 3); nothing here reads Supabase.
 * Mutations carry the body `intent_id` plus the `Idempotency-Key` header for the
 * shared IdempotencyInterceptor.
 */
import { backendApi } from "@/lib/api/backendApi";
import type {
  ClashExceptionItem,
  ClashExceptionRequestBody,
  ClashExceptionResult,
  ClashExceptionStatus,
  CurrentPublication,
  CursorPage,
  DeliveryItem,
  TimetableVersionItem,
  TimetableVersionState,
  UtilizationQuery,
  UtilizationReport,
  WithdrawalResult,
  WithdrawRequestBody,
} from "./types";

/** Target list page size is 25 and never more than 100 (cross-spec convention). */
export const TIMETABLE_PAGE_LIMIT = 25;
export const TIMETABLE_PAGE_MAX = 100;

type Raw = Record<string, unknown>;

function isRecord(value: unknown): value is Raw {
  return typeof value === "object" && value !== null;
}

function str(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/**
 * Normalize a keyset page. Accepts the `{ data, meta: { nextCursor, hasMore } }`
 * shape the deliveries route returns and an `{ items, next_cursor | nextCursor }`
 * shape. A shape we cannot read yields an empty, final page rather than a guess.
 */
export function toCursorPage<T>(payload: unknown, map: (row: Raw) => T | null): CursorPage<T> {
  if (!isRecord(payload)) return { items: [], nextCursor: null, hasMore: false };
  const rows = Array.isArray(payload.items)
    ? payload.items
    : Array.isArray(payload.data)
      ? payload.data
      : [];
  const meta = isRecord(payload.meta) ? payload.meta : payload;
  const nextCursor = str(meta.nextCursor) ?? str(meta.next_cursor);
  const hasMore =
    typeof meta.hasMore === "boolean"
      ? meta.hasMore
      : typeof meta.has_more === "boolean"
        ? meta.has_more
        : nextCursor !== null;
  const items = rows
    .filter(isRecord)
    .map(map)
    .filter((row): row is T => row !== null);
  return { items, nextCursor: hasMore ? nextCursor : null, hasMore: hasMore && nextCursor !== null };
}

const VERSION_STATES: readonly TimetableVersionState[] = [
  "draft",
  "validated",
  "published",
  "superseded",
  "withdrawn",
];

export function toVersionItem(row: Raw): TimetableVersionItem | null {
  const id = str(row.id);
  const state = VERSION_STATES.find((s) => s === row.state);
  if (!id || !state) return null;
  const versionNo = num(row.version_no);
  // A published, superseded or withdrawn version always has a number; drafts do not.
  if (versionNo === null && state !== "draft" && state !== "validated") return null;
  return {
    id,
    version_no: versionNo,
    name: str(row.name),
    state,
    published_at: str(row.published_at),
    withdrawn_at: str(row.withdrawn_at),
    supersedes: str(row.supersedes),
    base_version: num(row.base_version),
    pointer_version: num(row.pointer_version),
    school_timezone: str(row.school_timezone),
  };
}

function exceptionStatus(row: Raw): ClashExceptionStatus {
  const raw = str(row.status) ?? str(row.state);
  if (raw === "active" || raw === "stale" || raw === "expired") return raw;
  if (row.stale === true) return "stale";
  return "unknown";
}

function reviewerOf(row: Raw): string | null {
  if (isRecord(row.reviewer)) return str(row.reviewer.id) ?? str(row.reviewer.name);
  return str(row.reviewer_id) ?? str(row.reviewer);
}

export function toExceptionItem(row: Raw): ClashExceptionItem | null {
  const id = str(row.id);
  if (!id) return null;
  const offerings = Array.isArray(row.offering_version_ids)
    ? row.offering_version_ids
    : Array.isArray(row.offering_versions)
      ? row.offering_versions
      : [];
  return {
    id,
    reviewer_id: reviewerOf(row),
    reason: str(row.reason) ?? "",
    offering_version_ids: offerings.filter((v): v is string => typeof v === "string"),
    expires_at: str(row.expires_at) ?? str(row.expiry),
    status: exceptionStatus(row),
    slot_no_a: num(row.slot_no_a),
    slot_no_b: num(row.slot_no_b),
    cohort_id: str(row.cohort_id) ?? str(row.resource_id),
    accommodation_version: num(row.accommodation_version),
  };
}

export function toDeliveryItem(row: Raw): DeliveryItem | null {
  const id = str(row.id);
  const recipient = str(row.recipient_id);
  if (!id || !recipient) return null;
  return {
    id,
    recipient_id: recipient,
    state: str(row.state) ?? "unknown",
    attempt_count: num(row.attempt_count) ?? 0,
    last_failure_code: str(row.last_failure_code),
    updated_at: str(row.updated_at) ?? "",
  };
}

function pageParams(cursor: string | null, limit: number) {
  return {
    limit: Math.min(Math.max(1, limit), TIMETABLE_PAGE_MAX),
    ...(cursor ? { cursor } : {}),
  };
}

export async function fetchTimetableVersions(
  periodId: string,
  cursor: string | null,
  limit = TIMETABLE_PAGE_LIMIT,
): Promise<CursorPage<TimetableVersionItem>> {
  const { data } = await backendApi.get<unknown>("/timetables/versions", {
    params: { period_id: periodId, ...pageParams(cursor, limit) },
  });
  return toCursorPage(data, toVersionItem);
}

export async function fetchVersionExceptions(
  versionId: string,
  cursor: string | null,
  limit = TIMETABLE_PAGE_LIMIT,
): Promise<CursorPage<ClashExceptionItem>> {
  const { data } = await backendApi.get<unknown>(
    `/timetables/versions/${encodeURIComponent(versionId)}/exceptions`,
    { params: pageParams(cursor, limit) },
  );
  return toCursorPage(data, toExceptionItem);
}

export async function fetchVersionDeliveries(
  versionId: string,
  cursor: string | null,
  limit = TIMETABLE_PAGE_LIMIT,
): Promise<CursorPage<DeliveryItem>> {
  const { data } = await backendApi.get<unknown>(
    `/timetables/versions/${encodeURIComponent(versionId)}/deliveries`,
    { params: pageParams(cursor, limit) },
  );
  return toCursorPage(data, toDeliveryItem);
}

/**
 * The current publication of a period with its pointer version (from the resync
 * block). A period with nothing published answers TIMETABLE.NO_PUBLISHED_VERSION,
 * which is returned as null, not as an error.
 */
export async function fetchCurrentPublication(periodId: string): Promise<CurrentPublication | null> {
  try {
    const { data } = await backendApi.get<unknown>("/timetables/current", {
      params: { period_id: periodId, scope: "school", limit: 1 },
    });
    if (!isRecord(data) || !isRecord(data.version)) return null;
    const versionId = str(data.version.id);
    if (!versionId) return null;
    const resync = isRecord(data.resync) ? data.resync : {};
    return {
      versionId,
      versionNo: num(data.version.version_no),
      schoolTimezone: str(data.version.school_timezone),
      pointerVersion: num(resync.pointer_version),
    };
  } catch (error) {
    const response = isRecord(error) && isRecord(error.response) ? error.response : null;
    const body = response && isRecord(response.data) ? response.data : null;
    const envelope = body && isRecord(body.error) ? body.error : null;
    if (envelope?.code === "TIMETABLE.NO_PUBLISHED_VERSION") return null;
    throw error;
  }
}

export async function fetchUtilizationReport(
  query: UtilizationQuery,
): Promise<UtilizationReport> {
  const { data } = await backendApi.get<UtilizationReport>("/timetables/utilization", {
    params: { period_id: query.periodId, from: query.from, to: query.to },
  });
  return data;
}

export async function postWithdrawal(
  versionId: string,
  body: WithdrawRequestBody,
  idempotencyKey: string,
): Promise<WithdrawalResult> {
  const { data } = await backendApi.post<WithdrawalResult>(
    `/timetables/versions/${encodeURIComponent(versionId)}/withdraw`,
    body,
    { headers: { "Idempotency-Key": idempotencyKey } },
  );
  return data;
}

export async function postClashException(
  draftId: string,
  body: ClashExceptionRequestBody,
  idempotencyKey: string,
): Promise<ClashExceptionResult> {
  const { data } = await backendApi.post<ClashExceptionResult>(
    `/timetables/versions/${encodeURIComponent(draftId)}/exceptions`,
    body,
    { headers: { "Idempotency-Key": idempotencyKey } },
  );
  return data;
}
