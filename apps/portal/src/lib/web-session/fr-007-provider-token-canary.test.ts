/**
 * Feature 42 FR-007 (AC BP-BLUEPRINT-0117-R01-AC-001, BP-BLUEPRINT-0381-R01-AC-001,
 * BP-BLUEPRINT-0381-R02-AC-001): across login, status, refresh and logout the
 * browser uses only the HttpOnly cookie and the session-bound CSRF proof. A
 * seeded provider-token canary that a faulty server echoes must appear in no
 * storage, cache, client state, cookie or log, and no request carries a
 * Bearer token.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createBffSessionClient } from "./bff-session-client";
import { getCsrfProof } from "./csrf-proof";
import { purgeLegacyProviderSession } from "./local-private-state";

const CANARY = "provider-token-canary-7f3c9e";
const PRINCIPAL = {
  userId: "20000000-0000-4000-8000-000000000001",
  tenantId: "30000000-0000-4000-8000-000000000001",
  role: "teacher",
  mustChangePassword: false,
};
const csrf = (c: string) => c.repeat(43);

/** A server that leaks provider material into every session body. */
function leakyBody(csrfToken: string) {
  return {
    principal: { ...PRINCIPAL, access_token: CANARY },
    csrfToken,
    access_token: CANARY,
    refresh_token: CANARY,
    session: { access_token: CANARY, provider_token: CANARY },
  };
}

function leakyFetch() {
  return vi.fn(async (url: string, _init: RequestInit) => {
    if (url.endsWith("/login")) return { status: 200, json: async () => leakyBody(csrf("a")) } as Response;
    if (url.endsWith("/status")) return { status: 200, json: async () => leakyBody(csrf("b")) } as Response;
    if (url.endsWith("/refresh")) return { status: 200, json: async () => leakyBody(csrf("c")) } as Response;
    return { status: 204, json: async () => null } as Response;
  });
}

function storageDump(storage: Storage): string {
  const out: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i) ?? "";
    out.push(key, storage.getItem(key) ?? "");
  }
  return out.join("\n");
}

describe("FR-007 provider-token canary is absent from every browser-visible location", () => {
  const logs: unknown[] = [];
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    logs.length = 0;
    for (const level of ["log", "info", "warn", "error", "debug"] as const) {
      vi.spyOn(console, level).mockImplementation((...args: unknown[]) => {
        logs.push(args);
      });
    }
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("login, status, refresh and logout keep the canary out of state, storage, cookies and logs", async () => {
    const fetch = leakyFetch();
    const client = createBffSessionClient({ fetch, purge: async () => undefined });

    const login = await client.login("staff@school.test", "pw");
    expect(login.ok).toBe(true);
    await client.status();
    await client.refresh();
    const visibleWhileSignedIn = JSON.stringify(client.getState()) + String(getCsrfProof());
    await client.logout();

    const surfaces = [
      visibleWhileSignedIn,
      JSON.stringify(login),
      JSON.stringify(client.getState()),
      storageDump(localStorage),
      storageDump(sessionStorage),
      document.cookie,
      JSON.stringify(logs),
    ];
    for (const surface of surfaces) expect(surface).not.toContain(CANARY);

    // The projection kept exactly the allowlisted principal fields.
    expect(login).toEqual({ ok: true, principal: PRINCIPAL });
  });

  it("every request is same-origin cookie transport with no Authorization header", async () => {
    const fetch = leakyFetch();
    const client = createBffSessionClient({ fetch, purge: async () => undefined });
    await client.login("staff@school.test", "pw");
    await client.refresh();
    await client.logout();

    expect(fetch).toHaveBeenCalled();
    for (const [url, init] of fetch.mock.calls) {
      expect(url.startsWith("/api/v1/auth/web-session/")).toBe(true);
      expect(init.credentials).toBe("same-origin");
      expect(init.cache).toBe("no-store");
      const headers = init.headers as Record<string, string>;
      expect(Object.keys(headers).map((h) => h.toLowerCase())).not.toContain("authorization");
      expect(JSON.stringify(init)).not.toContain(CANARY);
    }
  });

  it("the CSRF proof lives in memory only and is cleared at logout", async () => {
    const client = createBffSessionClient({ fetch: leakyFetch(), purge: async () => undefined });
    await client.login("staff@school.test", "pw");
    expect(getCsrfProof()).toBe(csrf("a"));
    expect(storageDump(localStorage)).not.toContain(csrf("a"));
    expect(storageDump(sessionStorage)).not.toContain(csrf("a"));
    await client.logout();
    expect(getCsrfProof()).toBeNull();
  });

  it("a legacy persisted provider session on the device is removed before BFF use", () => {
    localStorage.setItem("sb-abcdefgh-auth-token", JSON.stringify({ access_token: CANARY }));
    localStorage.setItem("sb-abcdefgh-auth-token-code-verifier", CANARY);
    localStorage.setItem("accessibility-preferences", "{}");
    const removed = purgeLegacyProviderSession();
    expect(removed).toHaveLength(2);
    expect(storageDump(localStorage)).not.toContain(CANARY);
    expect(localStorage.getItem("accessibility-preferences")).toBe("{}");
  });

  it("in BFF mode the browser Supabase client persists and refreshes nothing", async () => {
    vi.resetModules();
    vi.stubEnv("VITE_PORTAL_SESSION_MODE", "bff");
    const createClient = vi.fn(() => ({}));
    vi.doMock("@supabase/supabase-js", () => ({ createClient }));
    vi.doMock("@/lib/offlineMode", () => ({ handleSupabaseError: vi.fn() }));
    await import("@/lib/auth/supabase-client");

    const calls = createClient.mock.calls as unknown as Array<[string, string, { auth: Record<string, unknown> }]>;
    const options = calls[0][2];
    expect(options.auth.persistSession).toBe(false);
    expect(options.auth.autoRefreshToken).toBe(false);
    expect(options.auth.detectSessionInUrl).toBe(false);
    const storage = options.auth.storage as Storage;
    storage.setItem("sb-x-auth-token", CANARY);
    expect(storage.getItem("sb-x-auth-token")).toBeNull();
    expect(storageDump(localStorage)).not.toContain(CANARY);
    vi.doUnmock("@supabase/supabase-js");
    vi.doUnmock("@/lib/offlineMode");
  });
});
