/**
 * Feature 42 FR-018 (AC BP-BLUEPRINT-0381-R03-AC-001, BP-BLUEPRINT-0154-R01-AC-001):
 * revoking the exact browser session (logout) or all sessions clears its
 * permitted local private state, reconciles a lost response to the same
 * revocation, and keeps policy-required unsynced work preserved under a fence
 * that the next principal cannot open.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LEGACY_OFFLINE_DB_NAMES } from "@/lib/offline/offline-purge";
import { createBffSessionClient } from "./bff-session-client";
import {
  CUSTODY_QUARANTINE_KEY,
  canPrincipalAccessCustodyStore,
  isCustodyStoreLocked,
  resetCustodyRegistryForTest,
} from "./custody-quarantine";
import { purgeLocalPrivateState } from "./local-private-state";

const USER_A = "20000000-0000-4000-8000-00000000000a";
const USER_B = "20000000-0000-4000-8000-00000000000b";
const CSRF = "Q".repeat(43);
const RESUME_KEY = "brightpath:student-import:resume";

function statusBody(userId: string) {
  return { principal: { userId, tenantId: null, role: "teacher", mustChangePassword: false }, csrfToken: CSRF };
}

function fakeIndexedDb() {
  const deleted: string[] = [];
  const factory = {
    deleteDatabase: vi.fn((name: string) => {
      const request: { onsuccess?: () => void; onerror?: () => void; onblocked?: () => void } = {};
      setTimeout(() => {
        deleted.push(name);
        request.onsuccess?.();
      }, 0);
      return request;
    }),
  };
  return { factory, deleted };
}

function fakeCaches(names: string[]) {
  const live = new Set(names);
  return {
    keys: vi.fn(async () => [...live]),
    delete: vi.fn(async (name: string) => live.delete(name)),
    live,
  };
}

describe("FR-018 local private state purge on revocation", () => {
  let idb: ReturnType<typeof fakeIndexedDb>;
  let caches: ReturnType<typeof fakeCaches>;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    resetCustodyRegistryForTest();
    idb = fakeIndexedDb();
    caches = fakeCaches(["workbox-runtime", "api-responses"]);
    vi.stubGlobal("indexedDB", idb.factory);
    vi.stubGlobal("caches", caches);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("clears query cache, app-owned keys, IndexedDB and Cache Storage; keeps device preferences", async () => {
    sessionStorage.setItem(`authContext_roles_${USER_A}`, "[]");
    sessionStorage.setItem("impersonation_token", "imp");
    sessionStorage.setItem("analytics_session_id", "an");
    localStorage.setItem(`onboarding_draft_${USER_A}_teacher`, "{}");
    localStorage.setItem("sb-abc-auth-token", "{}");
    localStorage.setItem("csrf_token", "legacy");
    localStorage.setItem("rate_limit_payment_inv-1", "UAK+legacy-ciphertext");
    localStorage.setItem("session_draft", "legacy-ciphertext");
    localStorage.setItem("brightpath:offline-sync-lock:x", "1");
    localStorage.setItem("accessibility-preferences", "{}");
    const queryClient = { clear: vi.fn() };

    const report = await purgeLocalPrivateState({ reason: "logout", ownerUserId: USER_A, queryClient });

    expect(queryClient.clear).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem(`authContext_roles_${USER_A}`)).toBeNull();
    expect(sessionStorage.getItem("impersonation_token")).toBeNull();
    expect(sessionStorage.getItem("analytics_session_id")).toBeNull();
    expect(localStorage.getItem(`onboarding_draft_${USER_A}_teacher`)).toBeNull();
    expect(localStorage.getItem("sb-abc-auth-token")).toBeNull();
    expect(localStorage.getItem("csrf_token")).toBeNull();
    expect(localStorage.getItem("rate_limit_payment_inv-1")).toBeNull();
    expect(localStorage.getItem("session_draft")).toBeNull();
    expect(localStorage.getItem("brightpath:offline-sync-lock:x")).toBeNull();
    expect(localStorage.getItem("accessibility-preferences")).toBe("{}");
    expect(idb.deleted.sort()).toEqual([...LEGACY_OFFLINE_DB_NAMES].sort());
    expect(caches.live.size).toBe(0);
    expect(report.deletedCaches.sort()).toEqual(["api-responses", "workbox-runtime"]);
  });

  it("policy-required unsynced work is preserved, fenced and inaccessible to the next principal", async () => {
    sessionStorage.setItem(RESUME_KEY, JSON.stringify({ intentId: "i-1" }));
    const report = await purgeLocalPrivateState({ reason: "revoked", ownerUserId: USER_A, queryClient: { clear() {} } });

    // Discarded nothing: the custody record survives the purge.
    expect(sessionStorage.getItem(RESUME_KEY)).toBe(JSON.stringify({ intentId: "i-1" }));
    expect(report.quarantine).not.toBeNull();
    expect(report.quarantine?.fenceId).toMatch(/^[0-9a-f]{32}$/);
    expect(report.quarantine?.stores).toContain(`sessionStorage-prefix:${RESUME_KEY}`);

    const ledger = localStorage.getItem(CUSTODY_QUARANTINE_KEY) ?? "";
    expect(ledger).toContain(report.quarantine!.fenceId);
    // The lock record carries a digest only, never the raw principal id.
    expect(ledger).not.toContain(USER_A);

    // No approved custody policy: locked for the next principal and the prior one.
    expect(isCustodyStoreLocked("sessionStorage-prefix", RESUME_KEY)).toBe(true);
    await expect(canPrincipalAccessCustodyStore("sessionStorage-prefix", RESUME_KEY, USER_B)).resolves.toBe(false);
    await expect(canPrincipalAccessCustodyStore("sessionStorage-prefix", RESUME_KEY, USER_A)).resolves.toBe(false);
  });

  it("logout revokes the exact session, purges for its owner and ends anonymous", async () => {
    const purge = vi.fn(async () => undefined);
    const fetch = vi.fn(async (url: string, _init?: RequestInit) =>
      url.endsWith("/login")
        ? ({ status: 200, json: async () => statusBody(USER_A) } as Response)
        : ({ status: 204, json: async () => null } as Response),
    );
    const flag = { value: false, get() { return this.value; }, set(v: boolean) { this.value = v; } };
    const client = createBffSessionClient({ fetch, purge, pendingLogout: flag });
    await client.login("a@school.test", "pw");

    await expect(client.logout()).resolves.toBe("revoked");
    expect(purge).toHaveBeenCalledWith("logout", USER_A);
    expect(client.getState()).toEqual({ kind: "anonymous" });
    expect(flag.value).toBe(false);
    const logoutCall = fetch.mock.calls.find(([url]) => url.endsWith("/logout"))!;
    expect(new Headers((logoutCall[1] as RequestInit).headers).get("x-bp-csrf")).toBe(CSRF);
  });

  it("a lost logout response is retried with the same cookie and reconciles to the same revocation", async () => {
    let logoutAttempts = 0;
    const fetch = vi.fn(async (url: string, _init?: RequestInit) => {
      if (url.endsWith("/login")) return { status: 200, json: async () => statusBody(USER_A) } as Response;
      logoutAttempts += 1;
      if (logoutAttempts === 1) throw new TypeError("network");
      // The first revoke committed: the retried handle is already revoked.
      return { status: 401, json: async () => null } as Response;
    });
    const client = createBffSessionClient({ fetch, purge: async () => undefined });
    await client.login("a@school.test", "pw");
    await expect(client.logout()).resolves.toBe("revoked");
    expect(logoutAttempts).toBe(2);
    expect(client.getState()).toEqual({ kind: "anonymous" });
  });

  it("an unconfirmed logout still purges locally and completes on the next load", async () => {
    const purge = vi.fn(async () => undefined);
    let offline = true;
    const fetch = vi.fn(async (url: string, _init?: RequestInit) => {
      if (url.endsWith("/login")) return { status: 200, json: async () => statusBody(USER_A) } as Response;
      if (offline) throw new TypeError("offline");
      if (url.endsWith("/status")) return { status: 401, json: async () => null } as Response;
      return { status: 204, json: async () => null } as Response;
    });
    const flag = { value: false, get() { return this.value; }, set(v: boolean) { this.value = v; } };
    const client = createBffSessionClient({ fetch, purge, pendingLogout: flag });
    await client.login("a@school.test", "pw");

    await expect(client.logout()).resolves.toBe("unconfirmed");
    expect(purge).toHaveBeenCalledWith("logout", USER_A);
    expect(flag.value).toBe(true);

    offline = false;
    const next = createBffSessionClient({ fetch, purge, pendingLogout: flag });
    await next.bootstrap();
    const urls = fetch.mock.calls.map(([url]) => url);
    expect(urls.lastIndexOf("/api/v1/auth/web-session/logout")).toBeLessThan(
      urls.lastIndexOf("/api/v1/auth/web-session/status"),
    );
    expect(flag.value).toBe(false);
  });

  it("revoke-all sends one intent under Idempotency-Key and replays the same key after a lost response", async () => {
    const bodies: Array<{ key: string; body: string }> = [];
    let attempts = 0;
    const fetch = vi.fn(async (url: string, init: RequestInit) => {
      if (url.endsWith("/login")) return { status: 200, json: async () => statusBody(USER_A) } as Response;
      const headers = init.headers as Record<string, string>;
      bodies.push({ key: headers["Idempotency-Key"], body: String(init.body) });
      attempts += 1;
      if (attempts === 1) throw new TypeError("lost");
      return { status: 204, json: async () => null } as Response;
    });
    const purge = vi.fn(async () => undefined);
    const client = createBffSessionClient({ fetch, purge });
    await client.login("a@school.test", "pw");

    await expect(client.revokeAll()).resolves.toBe("revoked");
    expect(bodies).toHaveLength(2);
    expect(bodies[0].key).toMatch(/^[0-9a-f-]{36}$/);
    expect(bodies[1].key).toBe(bodies[0].key);
    expect(JSON.parse(bodies[0].body)).toEqual({ intent_id: bodies[0].key });
    expect(purge).toHaveBeenCalledWith("revoked", USER_A);
  });

  it("revoke-all is disabled (not faked) while its route is not registered", async () => {
    const fetch = vi.fn(async (url: string, _init?: RequestInit) =>
      url.endsWith("/login")
        ? ({ status: 200, json: async () => statusBody(USER_A) } as Response)
        : ({ status: 404, json: async () => ({ error: { code: "RELEASE.OPERATION.DISABLED" } }) } as Response),
    );
    const purge = vi.fn(async () => undefined);
    const client = createBffSessionClient({ fetch, purge });
    await client.login("a@school.test", "pw");
    await expect(client.revokeAll()).resolves.toBe("disabled");
    expect(client.getState().kind).toBe("authenticated");
    expect(purge).not.toHaveBeenCalled();
  });
});
