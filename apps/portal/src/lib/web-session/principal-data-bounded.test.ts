/**
 * Feature 42 FR-012 / INV-VERIFY-013 (review of the bounded-fetch body fix): the principal data read that follows
 * every sign-in (`/users/me/profile` and the session-shared `/auth/roles`) is bounded like the session requests. An
 * unbounded read whose headers never come, or whose body stalls, would leave the portal loading for ever and keep the
 * session-scoped roles read in flight, so every other roles reader of that session would wait on it too.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { readSessionRoles, resetSessionRoles } from "@/lib/auth/session-roles";
import { loadPrincipalData } from "./bff-principal-data";
import type { FetchLike } from "./bff-session-http";

const BOUND_MS = vi.hoisted(() => 40);
vi.mock("@/lib/config", () => ({ getConfig: () => ({ api: { timeout: BOUND_MS } }) }));

const VERSION = `v1:${"a".repeat(64)}`;

/** The profile never answers; the roles answer sends headers and part of its body, then stalls. */
function hungReads(signals: Array<AbortSignal | null | undefined>): FetchLike {
  return async (input, init) => {
    signals.push(init.signal);
    if (!String(input).endsWith("/auth/roles")) return new Promise<Response>(() => undefined);
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"data":{"roles":'));
        init.signal?.addEventListener("abort", () => controller.error(new DOMException("aborted", "AbortError")));
      },
    });
    return new Response(stream, { status: 200, headers: { "content-type": "application/json" } });
  };
}

describe("the principal data read is bounded by the API timeout", () => {
  beforeEach(() => resetSessionRoles());

  it("a hung profile and a stalled roles body end as unavailable within the bound, with both requests aborted", async () => {
    const signals: Array<AbortSignal | null | undefined> = [];
    const outcome = await Promise.race([
      loadPrincipalData("u1", hungReads(signals)),
      new Promise<"still pending">((resolve) => setTimeout(() => resolve("still pending"), BOUND_MS * 25)),
    ]);
    expect(outcome).toEqual({ kind: "unavailable" });
    expect(signals).toHaveLength(2);
    expect(signals.every((signal) => signal?.aborted === true)).toBe(true);
  });

  it("after the bound the shared roles read is released, so the next reader asks the server again", async () => {
    await loadPrincipalData("u1", hungReads([]));
    const roles = await readSessionRoles(async () => ({ data: { roles: ["teacher"], authorityVersion: VERSION } }), {
      subject: "u1",
    });
    expect(roles.roles).toEqual(["teacher"]);
  });
});
