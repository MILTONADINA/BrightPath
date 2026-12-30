/**
 * PREFLIGHT G5.8 (PREFLIGHT_CHECKLIST Gate 5: "Logout/tenant switch/revocation
 * handles protected cached data"), INV-SEC-047. Start-up retires the legacy
 * `/service-worker.js` (retire-legacy-sw.ts), but a shared device that is never
 * reloaded keeps it registered, and it re-creates `brightpath-runtime` for the
 * next principal. These run the REAL session client and the REAL local purge:
 * after sign-out the legacy registration is unregistered BEFORE the caches are
 * deleted, every cache is gone, and a non-legacy registration is left alone.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withSignIn } from "@/lib/web-session/bff-preprincipal-wire.fixture";
import { createBffSessionClient } from "@/lib/web-session/bff-session-client";
import { resetCustodyRegistryForTest } from "@/lib/web-session/custody-quarantine";
import { purgeLocalPrivateState } from "@/lib/web-session/local-private-state";

const USER_A = "20000000-0000-4000-8000-00000000000a";
const CSRF = "Q".repeat(43);

const reply = (status: number, body: unknown = null): Response => ({ status, json: async () => body }) as Response;

function fakeServer() {
  // ADR-007 §7: the sign-in answers the subject reference; its status read answers the principal.
  const principal = { userId: USER_A, tenantId: null, role: "teacher", mustChangePassword: false };
  return vi.fn(
    withSignIn(principal, CSRF, async (url: string): Promise<Response> => {
      const path = url.split("/").pop();
      if (path === "status" || path === "refresh") return reply(401);
      return reply(204); // logout
    }),
  );
}

/** A browser with the legacy worker still registered, and one unrelated worker. */
function fakeBrowser() {
  const events: string[] = [];
  const registered = new Set(["legacy", "other"]);
  const registration = (id: string, scriptURL: string) => ({
    id,
    active: { scriptURL },
    unregister: vi.fn(async () => {
      events.push(`unregister:${id}`);
      return registered.delete(id);
    }),
  });
  const legacy = registration("legacy", `${location.origin}/service-worker.js?v=1`);
  const other = registration("other", `${location.origin}/sw-other.js`);
  const container = {
    getRegistrations: vi.fn(async () => [legacy, other].filter((r) => registered.has(r.id))),
  };
  const live = new Set(["brightpath-v1", "brightpath-runtime"]);
  const caches = {
    keys: vi.fn(async () => [...live]),
    delete: vi.fn(async (name: string) => {
      events.push(`delete:${name}`);
      return live.delete(name);
    }),
  };
  const idb = {
    deleteDatabase: vi.fn(() => {
      const request: { onsuccess?: () => void } = {};
      setTimeout(() => request.onsuccess?.(), 0);
      return request;
    }),
  };
  return { events, registered, legacy, other, container, caches, idb, live };
}

describe("G5.8 sign-out retires the legacy service worker", () => {
  let browser: ReturnType<typeof fakeBrowser>;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    resetCustodyRegistryForTest();
    browser = fakeBrowser();
    vi.stubGlobal("indexedDB", browser.idb);
    vi.stubGlobal("caches", browser.caches);
    Object.defineProperty(navigator, "serviceWorker", { configurable: true, value: browser.container });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(navigator, "serviceWorker");
  });

  it("logout unregisters the legacy worker before its caches are deleted, and no cache survives", async () => {
    const queryClient = { clear: vi.fn() };
    const tab = createBffSessionClient({
      fetch: fakeServer(),
      purge: (reason, owner) => purgeLocalPrivateState({ reason, ownerUserId: owner, queryClient }),
      pendingLogout: { get: () => false, set: () => undefined },
    });
    await tab.login("a@school.test", "pw");

    await expect(tab.logout()).resolves.toBe("revoked");

    expect(browser.legacy.unregister).toHaveBeenCalledTimes(1);
    expect(browser.registered.has("legacy")).toBe(false);
    expect(browser.live.size).toBe(0);
    const unregisteredAt = browser.events.indexOf("unregister:legacy");
    const firstDelete = browser.events.findIndex((event) => event.startsWith("delete:"));
    expect(unregisteredAt).toBeGreaterThanOrEqual(0);
    expect(unregisteredAt).toBeLessThan(firstDelete);
    // Only the legacy script is retired; another worker's registration is not.
    expect(browser.other.unregister).not.toHaveBeenCalled();
    expect(browser.registered.has("other")).toBe(true);
  });

  it("a failing unregister neither blocks sign-out nor leaves the user signed in, and caches are still purged", async () => {
    // Verifier addition (2026-11-28): unregister() rejects for the legacy worker.
    browser.legacy.unregister.mockImplementation(async () => {
      browser.events.push("unregister:legacy:rejected");
      throw new Error("InvalidStateError");
    });
    const queryClient = { clear: vi.fn() };
    const tab = createBffSessionClient({
      fetch: fakeServer(),
      purge: (reason, owner) => purgeLocalPrivateState({ reason, ownerUserId: owner, queryClient }),
      pendingLogout: { get: () => false, set: () => undefined },
    });
    await tab.login("a@school.test", "pw");
    expect(tab.getState().kind).toBe("authenticated");

    await expect(tab.logout()).resolves.toBe("revoked");

    expect(tab.getState().kind).toBe("anonymous");
    expect(browser.legacy.unregister).toHaveBeenCalledTimes(1);
    expect(browser.events.indexOf("unregister:legacy:rejected")).toBeLessThan(
      browser.events.findIndex((event) => event.startsWith("delete:")),
    );
    expect(browser.live.size).toBe(0);
    expect(queryClient.clear).toHaveBeenCalled();
  });

  it("a rejecting getRegistrations() does not stop the cache purge", async () => {
    browser.container.getRegistrations.mockImplementation(async () => {
      throw new Error("SecurityError");
    });
    const report = await purgeLocalPrivateState({ reason: "logout", ownerUserId: USER_A, queryClient: { clear: vi.fn() } });

    expect(browser.container.getRegistrations).toHaveBeenCalledTimes(1);
    expect(report.deletedCaches.slice().sort()).toEqual(["brightpath-runtime", "brightpath-v1"]);
    expect(browser.live.size).toBe(0);
  });

  it("the purge still deletes every cache and reports them when no worker API exists", async () => {
    Reflect.deleteProperty(navigator, "serviceWorker");
    const report = await purgeLocalPrivateState({ reason: "logout", ownerUserId: USER_A, queryClient: { clear: vi.fn() } });

    expect(report.deletedCaches.slice().sort()).toEqual(["brightpath-runtime", "brightpath-v1"]);
    expect(browser.live.size).toBe(0);
  });
});
