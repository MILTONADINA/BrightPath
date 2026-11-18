/**
 * Transport helpers for the feature 87 exam screens: envelope unwrapping,
 * intent ids and error classification. Every call goes through backendApi
 * (NestJS); nothing here talks to Supabase.
 */
import { backendApi } from "../backendApi";
import type { ExamApiErrorInfo, ExamApiErrorKind } from "./types";

/** Backend success responses may arrive raw or inside `{ success, data }`. */
export function unwrapEnvelope<T>(payload: unknown): T {
  if (
    payload !== null &&
    typeof payload === "object" &&
    !Array.isArray(payload) &&
    "success" in payload &&
    "data" in payload
  ) {
    return (payload as { data: T }).data;
  }
  return payload as T;
}

/** Bounded list: accepts a raw array or `{ data: [] }`; anything else is empty. */
export function unwrapList<T>(payload: unknown): T[] {
  const inner = unwrapEnvelope<unknown>(payload);
  if (Array.isArray(inner)) return inner as T[];
  if (inner && typeof inner === "object" && Array.isArray((inner as { data?: unknown }).data)) {
    return (inner as { data: T[] }).data;
  }
  return [];
}

/** A fresh client intent id. One id per user action; retries reuse it. */
export function newIntentId(): string {
  return crypto.randomUUID();
}

/**
 * Effectful POST. The intent id travels as the Idempotency-Key header (read by
 * the shared IdempotencyInterceptor) and, when the DTO declares it, as the body
 * `intent_id`. DTOs without the field (publish, cancel, supersede) reject unknown
 * body keys, so for those the header alone carries the intent.
 */
export async function postWithIntent<T>(
  path: string,
  intentId: string,
  body: Record<string, unknown> | undefined,
  options: { bodyIntent: boolean },
): Promise<T> {
  const payload = options.bodyIntent ? { ...(body ?? {}), intent_id: intentId } : body ?? {};
  const response = await backendApi.post(path, payload, {
    headers: { "Idempotency-Key": intentId },
  });
  return unwrapEnvelope<T>(response.data);
}

export async function getJson<T>(path: string, params?: Record<string, string | undefined>): Promise<T> {
  const response = await backendApi.get(path, { params });
  return response.data as T;
}

interface AxiosLikeError {
  response?: {
    status?: number;
    data?: { error?: { code?: unknown } };
    headers?: Record<string, unknown>;
  };
  request?: unknown;
}

function kindFor(status: number | null, code: string | null): ExamApiErrorKind {
  if (code && code.startsWith("RELEASE")) return "disabled";
  if (status === null) return "offline";
  if (status === 401 || status === 403) return "denied";
  if (status === 404) return "not_found";
  if (status === 409) return "conflict";
  if (status === 400 || status === 422) return "invalid";
  if (status === 429) return "rate_limited";
  if (status === 503) return "disabled";
  return "server";
}

/** Classify any thrown value into a renderable, non-disclosing error. */
export function classifyExamError(error: unknown): ExamApiErrorInfo {
  const candidate = (error ?? {}) as AxiosLikeError;
  const response = candidate.response;
  const status = typeof response?.status === "number" ? response.status : null;
  const rawCode = response?.data?.error?.code;
  const code = typeof rawCode === "string" ? rawCode : null;
  const headers = response?.headers ?? {};
  const rawId = headers["x-request-id"] ?? headers["X-Request-Id"];
  const correlationId = typeof rawId === "string" ? rawId : null;
  if (status === null && typeof navigator !== "undefined" && navigator.onLine === false) {
    return { kind: "offline", status, code, correlationId };
  }
  return { kind: kindFor(status, code), status, code, correlationId };
}
