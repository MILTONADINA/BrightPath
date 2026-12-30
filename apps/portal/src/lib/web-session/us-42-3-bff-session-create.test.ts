/**
 * Feature 42 US-42.3 (AC BP-SESSION-CREATE-AC-001, BP-BLUEPRINT-0107-R01-AC-001,
 * BP-BLUEPRINT-0117-R01-AC-001, BP-BLUEPRINT-0121-R01-AC-001): the portal
 * creates a session only through the enabled NestJS ceremony, holds only the
 * cookie and CSRF contract, shows generic identity-opaque outcomes, never
 * renders a foreign or stale principal, and reports auth-unavailable
 * explicitly when the BFF is disabled.
 */
import { describe, expect, it, vi } from "vitest";
import { createBffSessionClient } from "./bff-session-client";
import { getCsrfProof } from "./csrf-proof";
import { loadPrincipalData } from "./bff-principal-data";
import { resolvePortalSessionMode } from "./session-mode";
import { BFF_COPY } from "./bff-session-types";
import { answerBodyOf, isStatusUrl, statusBodyOf, subjectRefOf } from "@/lib/web-session/bff-preprincipal-wire.fixture";

const A = "20000000-0000-4000-8000-00000000000a";
const B = "20000000-0000-4000-8000-00000000000b";
const CSRF = "z".repeat(43);

/** The stage-two status read body (ADR-007 §7: the principal lives only here). */
const body = (userId: string, extra: Record<string, unknown> = {}) =>
  statusBodyOf({ userId, tenantId: null, role: "teacher", mustChangePassword: false, ...extra }, CSRF);
const respond = (status: number, json: unknown = null) => ({ status, json: async () => json }) as Response;
/** Sign-in and refresh answer the subject reference and the CSRF value only; status answers the principal. */
const reply = (url: string, userId: string) => respond(200, isStatusUrl(url) ? body(userId) : answerBodyOf({ userId }, CSRF));

describe("US-42.3 create one surface-appropriate session only after an enabled ceremony", () => {
  it("login posts credentials to NestJS only, same-origin, without CSRF or Authorization", async () => {
    const fetch = vi.fn(async (url: string, _init?: RequestInit) => reply(url, A));
    const client = createBffSessionClient({ fetch, purge: async () => undefined });
    const result = await client.login("staff@school.test", "pw");

    expect(result.ok).toBe(true);
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/v1/auth/web-session/login");
    expect(init.method).toBe("POST");
    expect(init.credentials).toBe("include");
    expect(init.redirect).toBe("error");
    const headers = init.headers as Record<string, string>;
    expect(headers).not.toHaveProperty("x-bp-csrf");
    expect(Object.keys(headers).map((h) => h.toLowerCase())).not.toContain("authorization");
    expect(JSON.parse(String(init.body))).toEqual({ email: "staff@school.test", password: "pw" });
    expect(client.getState()).toEqual({ kind: "authenticated", principal: body(A).principal });
    expect(getCsrfProof()).toBe(CSRF);
  });

  it("the session-bound CSRF proof is attached to unsafe cookie requests only", async () => {
    const fetch = vi.fn(async (url: string, _init?: RequestInit) => (url.endsWith("/logout") ? respond(204) : reply(url, A)));
    const client = createBffSessionClient({ fetch, purge: async () => undefined });
    await client.login("staff@school.test", "pw");
    await client.status();
    await client.refresh();
    const byPath = Object.fromEntries(
      fetch.mock.calls.map(([url, init]) => [url.split("/").pop(), (init as RequestInit).headers as Record<string, string>]),
    );
    expect(byPath.status).not.toHaveProperty("x-bp-csrf");
    expect(new Headers(byPath.refresh).get("x-bp-csrf")).toBe(CSRF);
  });

  it.each([
    [401, "invalid", BFF_COPY.invalid],
    [400, "invalid", BFF_COPY.invalid],
    [429, "throttled", "Too many attempts. Try again later."],
    [403, "rejected", BFF_COPY.rejected],
    [404, "disabled", BFF_COPY.disabled],
    [503, "degraded", "Sign-in is temporarily unavailable"],
  ])("login %i ends as generic %s without a session", async (status, reason, copy) => {
    const client = createBffSessionClient({ fetch: async () => respond(status), purge: async () => undefined });
    const result = await client.login("someone@school.test", "pw");
    expect(result).toEqual({ ok: false, reason });
    expect(BFF_COPY[reason as keyof typeof BFF_COPY]).toBe(copy);
    expect(client.getState().kind).not.toBe("authenticated");
  });

  it("network loss during login is the explicit offline state, nothing saved", async () => {
    const client = createBffSessionClient({
      fetch: async () => {
        throw new TypeError("Failed to fetch");
      },
      purge: async () => undefined,
    });
    await expect(client.login("a@school.test", "pw")).resolves.toEqual({ ok: false, reason: "offline" });
    expect(localStorage.length + sessionStorage.length).toBe(0);
  });

  it("a malformed or foreign-shaped principal never becomes a session", async () => {
    const cases: Array<(url: string) => Response> = [
      // A well-formed answer whose status read names a malformed principal.
      (url) => respond(200, isStatusUrl(url) ? body("not-a-uuid") : answerBodyOf({ userId: "not-a-uuid" }, CSRF)),
      (url) => respond(200, isStatusUrl(url) ? body(A) : { ...answerBodyOf({ userId: A }, CSRF), csrfToken: "short" }),
      (url) => respond(200, isStatusUrl(url) ? body(A) : { subjectReference: null, csrfToken: CSRF }),
      // The retired wire (a principal in the sign-in answer) is not an ADR-007 §7 answer.
      (url) => respond(200, isStatusUrl(url) ? body(A) : { principal: body(A).principal, csrfToken: CSRF }),
      // The status read names another subject than the answer did.
      (url) => respond(200, isStatusUrl(url) ? body(B) : { subjectReference: subjectRefOf(A), csrfToken: CSRF }),
    ];
    expect(cases).toHaveLength(5);
    for (const bad of cases) {
      const client = createBffSessionClient({ fetch: async (url: string) => bad(url), purge: async () => undefined });
      await expect(client.login("a@school.test", "pw")).resolves.toEqual({ ok: false, reason: "rejected" });
      expect(client.getState().kind).toBe("unknown");
    }
  });

  it("a different principal on the same browser purges the prior principal first", async () => {
    const purge = vi.fn(async () => undefined);
    let who = A;
    const client = createBffSessionClient({ fetch: async (url: string) => reply(url, who), purge });
    await client.login("a@school.test", "pw");
    who = B;
    await client.status();
    expect(purge).toHaveBeenCalledWith("principal-changed", A);
    expect(client.getState()).toMatchObject({ kind: "authenticated", principal: { userId: B } });
  });

  it("a disabled BFF is reported as auth-unavailable, not anonymous", async () => {
    const client = createBffSessionClient({ fetch: async () => respond(404), purge: async () => undefined });
    await expect(client.status()).resolves.toEqual({ kind: "unavailable", reason: "disabled" });
    expect(resolvePortalSessionMode({ production: true })).toBe("bff");
    expect(resolvePortalSessionMode({ production: false, mode: "off" })).toBe("unavailable");
    expect(resolvePortalSessionMode({ production: false, mode: "nonsense" })).toBe("bff");
    expect(resolvePortalSessionMode({ production: false })).toBe("bff");
  });

  it("authority is re-read live: no role cache, and a narrowed or foreign principal is denied", async () => {
    sessionStorage.clear();
    const ok = vi.fn(async (url: string, _init?: RequestInit) =>
      url.endsWith("/auth/roles")
        ? respond(200, { data: { roles: ["teacher"] } })
        : respond(200, { data: { id: A, tenant_id: null, school_id: null, full_name: null, email: null, phone: null, avatar_url: null } }),
    );
    await expect(loadPrincipalData(A, ok)).resolves.toMatchObject({ kind: "ok", roles: [{ role: "teacher" }] });
    expect(sessionStorage.length).toBe(0);
    for (const [, init] of ok.mock.calls) expect((init as RequestInit).credentials).toBe("same-origin");

    const narrowed = vi.fn(async () => respond(403, { error: { code: "AUTH.FORBIDDEN" } }));
    await expect(loadPrincipalData(A, narrowed)).resolves.toEqual({ kind: "denied" });

    const foreign = vi.fn(async (url: string, _init?: RequestInit) =>
      url.endsWith("/auth/roles") ? respond(200, { roles: ["admin"] }) : respond(200, { id: B }),
    );
    await expect(loadPrincipalData(A, foreign)).resolves.toEqual({ kind: "denied" });
  });

  it("a stale principal denied at the first protected read is fenced to reauthentication", async () => {
    const purge = vi.fn(async () => undefined);
    const client = createBffSessionClient({ fetch: async (url: string) => reply(url, A), purge });
    await client.login("a@school.test", "pw");
    await client.fenceFromDenial();
    expect(client.getState()).toEqual({ kind: "reauth_required" });
    expect(purge).toHaveBeenCalledWith("reauth", A);
  });
});
