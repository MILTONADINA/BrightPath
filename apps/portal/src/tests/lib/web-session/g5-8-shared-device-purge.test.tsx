/**
 * PREFLIGHT G5.8 (PREFLIGHT_CHECKLIST Gate 5: "Logout/tenant switch/revocation
 * handles protected cached data and unsynced intent"), FIRST_SCHOOL_PORTAL_V1
 * rows 7-9 (BP-SESSION-CREATE/REFRESH/REVOKE-001) and section 6 (online-only,
 * no local business data), Feature 42 FR-018 and Feature 40 FR-015.
 *
 * Unlike the unit tests beside it, these run the REAL session client against
 * the REAL local purge and a REAL React Query cache, with a fake server whose
 * single cookie is shared by every tab of the browser. They prove that on
 * logout, revoke-all, a revocation seen by another tab, a principal swap in
 * another tab and an in-flight late answer, nothing of the first principal
 * (query cache, private keys, legacy IndexedDB, Cache Storage) survives for
 * the next one, and the undecided custody record stays locked for everyone.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { answerBodyOf, statusBodyOf } from "@/lib/web-session/bff-preprincipal-wire.fixture";
import { LEGACY_OFFLINE_DB_NAMES } from "@/lib/offline/offline-purge";
import { createBffSessionClient, type BffSessionClient } from "@/lib/web-session/bff-session-client";
import { createBffTransportHooks } from "@/lib/web-session/bff-transport";
import {
  CUSTODY_QUARANTINE_KEY,
  canPrincipalAccessCustodyStore,
  digestOwner,
  isCustodyStoreLocked,
  resetCustodyRegistryForTest,
  registerCustodyStore,
} from "@/lib/web-session/custody-quarantine";
import { purgeLocalPrivateState, type PurgeReason } from "@/lib/web-session/local-private-state";

const auth = vi.hoisted(() => ({
  state: { userId: "principal-a" as string | null, tenantId: "tenant-1" as string | null, schoolId: "school-1" as string | null },
}));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({
    user: auth.state.userId ? { id: auth.state.userId } : null,
    getCurrentTenantId: () => auth.state.tenantId,
    getCurrentOrganizationId: () => auth.state.schoolId,
  }),
}));

import { PortalPrincipalBoundary } from "@/layouts/PortalPrincipalBoundary";

const USER_A = "20000000-0000-4000-8000-00000000000a";
const USER_B = "20000000-0000-4000-8000-00000000000b";
const CSRF = "Q".repeat(43);
const RESUME_KEY = "onboarding_draft_policy-required-fixture";
const A_SECRET = "Learner of principal A";
const ROSTER_KEY = ["learners", "roster"];

const reply = (status: number, body: unknown = null): Response => ({ status, json: async () => body }) as Response;
const statusBody = (userId: string) =>
  statusBodyOf({ userId, tenantId: null, role: "teacher", mustChangePassword: false }, CSRF);
/** ADR-007 §7: sign-in and refresh answer the subject reference and the CSRF value only. */
const answerBody = (userId: string) => answerBodyOf({ userId }, CSRF);

/** One browser cookie jar shared by every tab: `cookie` is the server session it names. */
function fakeServer() {
  const server = { cookie: null as string | null, hold: null as Promise<void> | null };
  const fetch = vi.fn(async (url: string, init?: RequestInit): Promise<Response> => {
    const path = url.split("/").pop();
    if (path === "login") {
      server.cookie = String(init?.body ?? "").includes("b@school.test") ? USER_B : USER_A;
      return reply(200, answerBody(server.cookie));
    }
    if (path === "status" || path === "refresh") {
      const answeredFor = server.cookie;
      if (server.hold) await server.hold;
      if (!answeredFor) return reply(401);
      return reply(200, path === "status" ? statusBody(answeredFor) : answerBody(answeredFor));
    }
    server.cookie = null; // logout or revoke-all
    return reply(204);
  });
  return { server, fetch };
}

function fakeBrowserStores() {
  const deleted: string[] = [];
  const idb = {
    deleteDatabase: vi.fn((name: string) => {
      const request: { onsuccess?: () => void } = {};
      setTimeout(() => {
        deleted.push(name);
        request.onsuccess?.();
      }, 0);
      return request;
    }),
  };
  const live = new Set(["brightpath-runtime", "api-responses"]);
  const caches = { keys: vi.fn(async () => [...live]), delete: vi.fn(async (name: string) => live.delete(name)) };
  return { idb, caches, deleted, live };
}

/** Everything principal A leaves on the shared device during a session. */
function seedPrincipalA(queryClient: QueryClient) {
  queryClient.setQueryData(ROSTER_KEY, [A_SECRET]);
  sessionStorage.setItem(`authContext_roles_${USER_A}`, JSON.stringify(["teacher"]));
  sessionStorage.setItem(RESUME_KEY, JSON.stringify({ intentId: "intent-a" }));
  localStorage.setItem(`onboarding_draft_${USER_A}_teacher`, JSON.stringify({ note: A_SECRET }));
  localStorage.setItem("brightpath:offline-sync-lock:attendance", "1");
  localStorage.setItem("sb-local-auth-token", "{}");
}

function webStorageDump(): string {
  const all: string[] = [];
  for (const store of [localStorage, sessionStorage]) {
    for (let i = 0; i < store.length; i++) {
      const key = store.key(i)!;
      all.push(`${key}=${store.getItem(key)}`);
    }
  }
  return all.join("\n");
}

describe("G5.8 shared-device purge on logout, revocation and principal change", () => {
  let queryClient: QueryClient;
  let stores: ReturnType<typeof fakeBrowserStores>;
  let purges: Array<[PurgeReason, string | null]>;
  let net: ReturnType<typeof fakeServer>;

  /** Web Storage, IndexedDB and Cache Storage are shared by tabs; each tab has its own query cache. */
  const newTab = (tabCache: QueryClient = queryClient): BffSessionClient =>
    createBffSessionClient({
      fetch: net.fetch,
      purge: (reason, owner) => {
        purges.push([reason, owner]);
        return purgeLocalPrivateState({ reason, ownerUserId: owner, queryClient: tabCache });
      },
      pendingLogout: { get: () => false, set: () => undefined },
    });

  /** Records what was cached at the instant each principal became authenticated. */
  const watchAuthenticated = (client: BffSessionClient) => {
    const seen: Array<{ userId: string; cached: number; roster: unknown }> = [];
    client.subscribe(() => {
      const state = client.getState();
      if (state.kind === "authenticated") {
        seen.push({
          userId: state.principal.userId,
          cached: queryClient.getQueryCache().getAll().length,
          roster: queryClient.getQueryData(ROSTER_KEY),
        });
      }
    });
    return seen;
  };

  const expectNothingOfA = async (reason: PurgeReason) => {
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
    expect(webStorageDump()).not.toContain(USER_A);
    expect(webStorageDump()).not.toContain(A_SECRET);
    expect(localStorage.getItem("brightpath:offline-sync-lock:attendance")).toBeNull();
    expect(localStorage.getItem("sb-local-auth-token")).toBeNull();
    expect(stores.deleted.slice().sort()).toEqual([...LEGACY_OFFLINE_DB_NAMES].sort());
    expect(stores.live.size).toBe(0);
    // The undecided custody record is kept, but locked for B and for A alike.
    expect(sessionStorage.getItem(RESUME_KEY)).toBe(JSON.stringify({ intentId: "intent-a" }));
    expect(isCustodyStoreLocked("sessionStorage-prefix", RESUME_KEY)).toBe(true);
    // ...under a fence written by THIS purge, owned by A's digest only.
    const ledger = JSON.parse(localStorage.getItem(CUSTODY_QUARANTINE_KEY) ?? "{}");
    expect(ledger.records?.[ledger.records.length - 1]).toMatchObject({
      reason,
      ownerDigest: await digestOwner(USER_A),
      stores: [`sessionStorage-prefix:${RESUME_KEY}`],
    });
    await expect(canPrincipalAccessCustodyStore("sessionStorage-prefix", RESUME_KEY, USER_B)).resolves.toBe(false);
    await expect(canPrincipalAccessCustodyStore("sessionStorage-prefix", RESUME_KEY, USER_A)).resolves.toBe(false);
  };

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    resetCustodyRegistryForTest();
    registerCustodyStore({ name: RESUME_KEY, kind: "sessionStorage-prefix" });
    queryClient = new QueryClient();
    stores = fakeBrowserStores();
    purges = [];
    net = fakeServer();
    vi.stubGlobal("indexedDB", stores.idb);
    vi.stubGlobal("caches", stores.caches);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    queryClient.clear();
  });

  it("logout then a second user's sign-in: the second user starts with nothing of the first", async () => {
    const tab = newTab();
    const seen = watchAuthenticated(tab);
    await tab.login("a@school.test", "pw");
    seedPrincipalA(queryClient);

    await expect(tab.logout()).resolves.toBe("revoked");
    await tab.login("b@school.test", "pw");

    expect(purges).toEqual([["logout", USER_A]]);
    expect(seen[seen.length - 1]).toEqual({ userId: USER_B, cached: 0, roster: undefined });
    await expectNothingOfA("logout");
  });

  it("revoke-all purges this device before anyone else can sign in on it", async () => {
    const tab = newTab();
    await tab.login("a@school.test", "pw");
    seedPrincipalA(queryClient);

    await expect(tab.revokeAll()).resolves.toBe("revoked");

    expect(purges).toEqual([["revoked", USER_A]]);
    expect(tab.getState()).toEqual({ kind: "anonymous" });
    await expectNothingOfA("revoked");
  });

  it("a revocation made in another tab purges this tab on its next protected request", async () => {
    const thisTab = newTab();
    const otherTab = newTab(new QueryClient());
    await thisTab.login("a@school.test", "pw");
    await otherTab.status();

    await otherTab.logout(); // the shared cookie is revoked at the server
    // This tab still holds A's in-memory cache and keeps writing A's state.
    seedPrincipalA(queryClient);
    stores.deleted.length = 0;
    stores.live.add("brightpath-runtime");
    purges.length = 0;
    // A business read in this tab answers 401: the transport asks for one refresh.
    await expect(createBffTransportHooks(thisTab).recoverFromUnauthorized()).resolves.toBe(false);

    expect(thisTab.getState()).toEqual({ kind: "reauth_required" });
    expect(purges).toEqual([["reauth", USER_A]]);
    await expectNothingOfA("reauth");
  });

  it("another tab signing in as a different principal purges the first before the second renders here", async () => {
    const thisTab = newTab();
    const seen = watchAuthenticated(thisTab);
    await thisTab.login("a@school.test", "pw");
    seedPrincipalA(queryClient);

    await newTab(new QueryClient()).login("b@school.test", "pw"); // the shared cookie now names B
    await thisTab.status();

    expect(purges).toEqual([["principal-changed", USER_A]]);
    expect(seen.map((s) => s.userId)).toEqual([USER_A, USER_B]);
    expect(seen[1]).toEqual({ userId: USER_B, cached: 0, roster: undefined });
    await expectNothingOfA("principal-changed");
  });

  it("an in-flight status answered after logout cannot resurrect the first principal", async () => {
    const tab = newTab();
    await tab.login("a@school.test", "pw");
    seedPrincipalA(queryClient);
    let release!: () => void;
    net.server.hold = new Promise<void>((resolve) => (release = resolve));
    const late = tab.status(); // captured while the cookie still names A

    await tab.logout();
    release();
    await late;

    expect(tab.getState()).toEqual({ kind: "anonymous" });
    expect(purges).toEqual([["logout", USER_A]]);
    await expectNothingOfA("logout");
  });
});

describe("G5.8 tenant or school switch on the authenticated shell", () => {
  it("never renders the previous tenant's cached data under the next tenant, and empties the cache", async () => {
    const client = new QueryClient();
    auth.state = { userId: "principal-a", tenantId: "tenant-1", schoolId: "school-1" };
    client.setQueryData(ROSTER_KEY, [A_SECRET]);
    const painted: string[] = [];
    function Probe() {
      const roster = client.getQueryData<string[]>(ROSTER_KEY);
      painted.push(`${auth.state.tenantId}/${auth.state.schoolId}:${roster?.join(",") ?? ""}`);
      return <p>{roster?.join(",")}</p>;
    }
    const tree = () => (
      <QueryClientProvider client={client}>
        <PortalPrincipalBoundary>
          <Probe />
        </PortalPrincipalBoundary>
      </QueryClientProvider>
    );
    const view = render(tree());
    // The boundary clears on first admission too; re-seed as if tenant-1 fetched it.
    act(() => client.setQueryData(ROSTER_KEY, [A_SECRET]));
    view.rerender(tree());

    auth.state = { userId: "principal-a", tenantId: "tenant-2", schoolId: "school-9" };
    await act(async () => {
      view.rerender(tree());
    });

    expect(painted.some((p) => p.startsWith("tenant-1/school-1:") && p.includes(A_SECRET))).toBe(true);
    expect(painted.filter((p) => p.startsWith("tenant-2/")).every((p) => !p.includes(A_SECRET))).toBe(true);
    expect(painted.some((p) => p.startsWith("tenant-2/"))).toBe(true);
    expect(client.getQueryCache().getAll()).toHaveLength(0);
    expect(view.queryByText(A_SECRET)).toBeNull();
  });
});
