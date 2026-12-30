import { backendApi } from "@/lib/api/backendApi";
import { isSaveOutcomeUnknown } from "@/lib/domain-persistence/save-outcome";

/**
 * Announcement and message version client (feature 15 FR-001, FR-013, FR-014).
 * Backend only: the portal never derives the audience, never counts recipients
 * and never decides whether an edit is allowed. Every mutation sends one stable
 * intent id that doubles as the Idempotency-Key, so a retry after a lost
 * response replays the committed version instead of creating a second one.
 *
 * Presentation flag only. LB-07-COMMS keeps these operations disabled; the
 * backend is the authority and answers 404 while they are disabled. The screen
 * stays inert unless this flag is explicitly "true" (deny by default).
 */
export const COMMS_VERSIONS_ENABLED: boolean =
  import.meta.env.VITE_COMMS_VERSIONS_ENABLED === "true";

export const AUDIENCE_REFS = ["all", "students", "parents", "teachers", "staff", "class"] as const;
export type AudienceRef = (typeof AUDIENCE_REFS)[number];

export type AnnouncementVersionKind = "PUBLISH" | "CORRECTION" | "WITHDRAWAL" | "REPUBLISH";
export type MessageVersionKind = "ORIGINAL" | "EDIT" | "RETRACTION";

export interface AudienceMaterialization {
  /** Server estimate; null when not yet estimated. Never a caller count. */
  estimated: number | null;
  committed: number;
  excluded: number;
  status: "NOT_MATERIALIZED" | "PARTIAL" | "COMPLETE" | string;
}

export interface AnnouncementVersion {
  announcement_id: string;
  version: number;
  kind: AnnouncementVersionKind | string;
  title: string;
  content: string;
  audience_ref: AudienceRef | string;
  class_id: string | null;
  effective_at: string;
  expires_at: string | null;
  author_id: string;
  audience: AudienceMaterialization;
  replayed: boolean;
  created_at: string;
}

export interface VersionPage<T> {
  data: T[];
  next_before_version: number | null;
}

export interface PublishAnnouncementRequest {
  title: string;
  content: string;
  audience_ref: AudienceRef;
  class_id?: string;
  effective_at: string;
  expires_at?: string;
  intent_id: string;
}

export interface CorrectAnnouncementRequest {
  title?: string;
  content: string;
  base_version: number;
  intent_id: string;
}

export interface LifecycleRequest {
  base_version: number;
  intent_id: string;
}

export interface MessageVersion {
  message_id: string;
  version: number;
  kind: MessageVersionKind | string;
  content: string | null;
  attachments_retained: number;
  audience_size: number;
  editor_id: string;
  replayed: boolean;
  created_at: string;
}

export interface EditMessageRequest {
  body: string;
  base_version: number;
  intent_id: string;
}

export interface MessageRetraction {
  message_id: string;
  retracted: boolean;
  version: number;
  evidence_preserved: boolean;
  evidence_held: boolean;
  provider_cancellation: "NOT_ATTEMPTED" | string;
  replayed: boolean;
}

export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const HISTORY_PAGE_SIZE = 25;

export function newIntentId(): string {
  return globalThis.crypto.randomUUID();
}

function unwrap<T>(body: unknown): T {
  if (body && typeof body === "object" && "data" in body && "success" in body) {
    return (body as { data: T }).data;
  }
  return body as T;
}

const enc = encodeURIComponent;

async function postIntent<T>(path: string, body: { intent_id: string }): Promise<T> {
  const { data } = await backendApi.post(path, body, {
    headers: { "Idempotency-Key": body.intent_id },
  });
  return unwrap<T>(data);
}

export function publishAnnouncement(request: PublishAnnouncementRequest) {
  return postIntent<AnnouncementVersion>("/announcements", request);
}

export function correctAnnouncement(id: string, request: CorrectAnnouncementRequest) {
  return postIntent<AnnouncementVersion>(`/announcements/${enc(id)}/corrections`, request);
}

export function withdrawAnnouncement(id: string, request: LifecycleRequest) {
  return postIntent<AnnouncementVersion>(`/announcements/${enc(id)}/withdraw`, request);
}

export function republishAnnouncement(id: string, request: LifecycleRequest) {
  return postIntent<AnnouncementVersion>(`/announcements/${enc(id)}/republish`, request);
}

export async function fetchAnnouncementVersions(
  id: string,
  beforeVersion?: number,
): Promise<VersionPage<AnnouncementVersion>> {
  const { data } = await backendApi.get(`/announcements/${enc(id)}/versions`, {
    params: { limit: HISTORY_PAGE_SIZE, ...(beforeVersion ? { before_version: beforeVersion } : {}) },
  });
  return unwrap<VersionPage<AnnouncementVersion>>(data);
}

export function editMessage(messageId: string, request: EditMessageRequest) {
  return postIntent<MessageVersion>(`/messages/${enc(messageId)}/versions`, request);
}

export function retractMessage(messageId: string, intentId: string) {
  return postIntent<MessageRetraction>(`/messages/${enc(messageId)}/retract`, {
    intent_id: intentId,
  });
}

export async function fetchMessageVersions(
  messageId: string,
  beforeVersion?: number,
): Promise<VersionPage<MessageVersion>> {
  const { data } = await backendApi.get(`/messages/${enc(messageId)}/versions`, {
    params: { limit: HISTORY_PAGE_SIZE, ...(beforeVersion ? { before_version: beforeVersion } : {}) },
  });
  return unwrap<VersionPage<MessageVersion>>(data);
}

export interface VersionsError {
  code: string | null;
  currentVersion: number | null;
  offline: boolean;
  /** A failed save with no answer, a 408 or an uncoded 5xx: it may have been applied (INV-VERIFY-191). */
  unconfirmed?: boolean;
}

/**
 * Read the stable code from the backend envelope (never by HTTP status alone).
 * `save` marks a failed write, whose unknown outcome is reported as unconfirmed.
 */
export function versionsError(error: unknown, save = false): VersionsError {
  const e = error as { response?: { data?: unknown }; request?: unknown };
  const body = e?.response?.data as
    | { code?: unknown; details?: unknown; error?: { code?: unknown; details?: unknown } }
    | undefined;
  const code = body?.error?.code ?? body?.code;
  const details = (body?.error?.details ?? body?.details) as { current_version?: unknown } | null;
  const current = details?.current_version;
  return {
    code: typeof code === "string" ? code : null,
    currentVersion: typeof current === "number" ? current : null,
    offline: !e?.response && typeof navigator !== "undefined" && navigator.onLine === false,
    unconfirmed: save && !(typeof code === "string" && ERROR_COPY[code]) && isSaveOutcomeUnknown(error),
  };
}

export const STALE_BASE_CODES = new Set(["ANNOUNCEMENT.VERSION.STALE_BASE", "MESSAGE.VERSION.STALE_BASE"]);

const ERROR_COPY: Record<string, string> = {
  "ANNOUNCEMENT.VERSION.STALE_BASE":
    "This announcement changed since you opened it. Nothing was saved. Reload the history, review the latest version and try again.",
  "MESSAGE.VERSION.STALE_BASE":
    "This message changed since you opened it. Nothing was saved. Reload the history, review the latest version and try again.",
  "ANNOUNCEMENT.STATE.CONFLICT":
    "That change does not fit the announcement's current state (for example it is already withdrawn). Nothing was saved.",
  "ANNOUNCEMENT.INTENT.CONFLICT":
    "This request was already used for a different announcement change. Start again.",
  "MESSAGE.INTENT.CONFLICT": "This request was already used for a different message change. Start again.",
  "ANNOUNCEMENT.AUDIENCE.INVALID":
    "That audience is not available to you. Choose an audience in your school, and a class only for a class audience.",
  "ANNOUNCEMENT.SCHEDULE.INVALID": "The expiry time must be after the effective time.",
  "MESSAGE.EDIT.POLICY_DENIED": "The editing policy does not allow this change. Nothing was saved.",
  "OPERATION.NOT_PERMITTED": "You do not have permission to do this.",
  "RESOURCE.NOT_FOUND": "Not found, or this operation is not enabled for your school.",
};

export function versionsErrorMessage(err: VersionsError): string {
  if (err.unconfirmed) {
    return "We could not confirm whether this was saved. Try again: the retry sends the same request and cannot apply it twice.";
  }
  if (err.offline) return "You are offline. Nothing was saved.";
  const copy = (err.code && ERROR_COPY[err.code]) || "The request failed. Nothing was saved.";
  if (err.code && STALE_BASE_CODES.has(err.code) && err.currentVersion !== null) {
    return `${copy} The latest version is now ${err.currentVersion}.`;
  }
  return copy;
}
