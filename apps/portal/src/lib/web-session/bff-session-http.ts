/**
 * Feature 42 FR-007 transport for the ADR-005 session endpoints
 * (`/api/v1/auth/web-session/*`, BffWebSessionController).
 *
 * Every request is same-origin, carries only the HttpOnly cookie
 * (`credentials: 'same-origin'`) and, for unsafe methods, the in-memory
 * session-bound `x-bp-csrf` proof. It never sets `Authorization`, never reads
 * `document.cookie`, disables HTTP caching and refuses redirects. Response
 * bodies are reduced to an allowlisted projection, so a provider token that a
 * faulty server might echo is dropped before it can reach state or storage.
 */
import { csrfHeadersFor, isCsrfProofShape } from "./csrf-proof";
import type { BffPrincipal } from "./bff-session-types";

export const BFF_SESSION_BASE = "/api/v1/auth/web-session";

export type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

export interface BffHttpResult {
  /** HTTP status, or 0 when no response was received (network loss). */
  status: number;
  body: unknown;
}

export interface BffRequest {
  method: "GET" | "POST";
  path: string;
  body?: Record<string, unknown>;
  /** Attach the session-bound CSRF proof (unsafe cookie requests). */
  csrf?: boolean;
  idempotencyKey?: string;
}

export async function bffRequest(fetcher: FetchLike, request: BffRequest): Promise<BffHttpResult> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (request.body !== undefined) headers["Content-Type"] = "application/json";
  if (request.csrf) Object.assign(headers, csrfHeadersFor(request.method));
  if (request.idempotencyKey) headers["Idempotency-Key"] = request.idempotencyKey;
  let response: Response;
  try {
    response = await fetcher(`${BFF_SESSION_BASE}${request.path}`, {
      method: request.method,
      credentials: "same-origin",
      cache: "no-store",
      redirect: "error",
      headers,
      body: request.body === undefined ? undefined : JSON.stringify(request.body),
    });
  } catch {
    return { status: 0, body: null };
  }
  let body: unknown = null;
  if (response.status !== 204) {
    try {
      body = await response.json();
    } catch {
      body = null;
    }
  }
  return { status: response.status, body };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface ParsedSessionStatus {
  principal: BffPrincipal;
  csrfToken: string;
}

/**
 * Allowlist projection of BffSessionStatusDto. Anything outside
 * `{ principal: { userId, tenantId, role, mustChangePassword }, csrfToken }`
 * is discarded; a malformed body is treated as no session.
 */
export function parseSessionStatus(body: unknown): ParsedSessionStatus | null {
  if (typeof body !== "object" || body === null) return null;
  const record = body as Record<string, unknown>;
  const principal = record.principal as Record<string, unknown> | undefined;
  if (typeof principal !== "object" || principal === null) return null;
  const { userId, tenantId, role, mustChangePassword } = principal;
  if (typeof userId !== "string" || !UUID.test(userId)) return null;
  if (tenantId !== null && (typeof tenantId !== "string" || !UUID.test(tenantId))) return null;
  if (typeof role !== "string" || role.length === 0 || role.length > 64) return null;
  if (typeof mustChangePassword !== "boolean") return null;
  if (!isCsrfProofShape(record.csrfToken)) return null;
  return {
    principal: { userId, tenantId: tenantId as string | null, role, mustChangePassword },
    csrfToken: record.csrfToken,
  };
}

/** Disabled (route absent / unadmitted) or degraded (authority/storage down). */
export function unavailableReasonFor(status: number): "disabled" | "degraded" | "offline" | null {
  if (status === 0) return "offline";
  if (status === 404 || status === 501) return "disabled";
  if (status === 503 || status === 502 || status === 504) return "degraded";
  return null;
}

/** Random v4 UUID for intent ids / Idempotency-Key values. */
export function newIntentId(): string {
  const c = globalThis.crypto as Crypto & { randomUUID?: () => string };
  if (typeof c.randomUUID === "function") return c.randomUUID();
  const b = new Uint8Array(16);
  c.getRandomValues(b);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
