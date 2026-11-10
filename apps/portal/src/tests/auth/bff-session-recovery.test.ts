/**
 * ADR-005 portal session recovery (PR #521 findings 1-3). The real transport,
 * identity, MFA helper and restore run; only the HTTP adapters are replaced.
 */
import { AxiosHeaders, AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const CSRF = "A".repeat(43);
const ROTATED = "B".repeat(43);
const FRESH = "C".repeat(43);
const principal = {
  userId: "user-1",
  tenantId: "tenant-1",
  role: "authenticated",
  mustChangePassword: false,
};
// The global ResponseInterceptor wraps plain payloads as { success, data, meta }.
const enveloped = (data: unknown) => ({
  success: true,
  data,
  meta: { timestamp: "2026-11-09T00:00:00.000Z" },
});
const session = (csrfToken: string) => enveloped({ principal, csrfToken });

type Reply = { status: number; body?: unknown };
type Route = Reply | ((config: InternalAxiosRequestConfig) => Reply);

function fakeAdapter(routes: Record<string, Route>, seen: InternalAxiosRequestConfig[]) {
  return async (config: InternalAxiosRequestConfig): Promise<AxiosResponse> => {
    seen.push(config);
    const key = `${(config.method ?? "get").toUpperCase()} ${config.url}`;
    const route = routes[key];
    if (!route) throw new Error(`unrouted ${key}`);
    const reply = typeof route === "function" ? route(config) : route;
    const response: AxiosResponse = {
      data: reply.body ?? "",
      status: reply.status,
      statusText: String(reply.status),
      headers: new AxiosHeaders(),
      config,
    };
    if (reply.status >= 400) {
      throw new AxiosError(`HTTP ${reply.status}`, AxiosError.ERR_BAD_REQUEST, config, undefined, response);
    }
    return response;
  };
}

const headerOf = (config: InternalAxiosRequestConfig, name: string): string | null => {
  const value = AxiosHeaders.from(config.headers).get(name);
  return typeof value === "string" ? value : null;
};

async function loadBffModules() {
  vi.resetModules();
  vi.stubEnv("VITE_BFF_WEB_SESSION", "true");
  const bff = await import("@/lib/auth/bff-web-session");
  const api = await import("@/lib/api/backend-api-client");
  const restore = await import("@/contexts/bff-session-restore");
  const sessionsMfa = await import("@/lib/api/sessions/sessions-mfa.helper");
  return { bff, api, restore, sessionsMfa };
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 20));

describe("ADR-005 BFF session recovery (PR #521 findings 1-3)", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("finding 1: TOTP verification resolves the user from the BFF principal, not a Supabase session", async () => {
    const { bff, sessionsMfa } = await loadBffModules();
    const seen: InternalAxiosRequestConfig[] = [];
    bff.bffHttp.defaults.adapter = fakeAdapter(
      { "POST /auth/web-session/login": { status: 200, body: session(CSRF) } },
      [],
    );
    const api = await import("@/lib/api/backendApi");
    api.backendApi.defaults.adapter = fakeAdapter(
      { "POST /security/mfa/user-1/verify": { status: 200, body: { valid: true } } },
      seen,
    );

    await bff.bffLogin("staff@school.example", "pw");
    const result = await sessionsMfa.verifyTOTPCode("123456");

    expect(result).toEqual({ valid: true });
    expect(seen.map((config) => config.url)).toEqual(["/security/mfa/user-1/verify"]);
  });

  it("finding 2: a 401 with a live cookie rotates once and adopts the principal instead of dropping the session", async () => {
    const { bff, restore } = await loadBffModules();
    let statusCalls = 0;
    const refreshHeaders: Array<string | null> = [];
    bff.bffHttp.defaults.adapter = fakeAdapter(
      {
        "POST /auth/web-session/login": { status: 200, body: session(CSRF) },
        "GET /auth/web-session/status": () => {
          statusCalls += 1;
          return statusCalls === 1 ? { status: 401 } : { status: 200, body: session(ROTATED) };
        },
        "GET /auth/web-session/csrf": { status: 200, body: enveloped({ csrfToken: CSRF }) },
        "POST /auth/web-session/refresh": (config) => {
          refreshHeaders.push(headerOf(config, "X-BP-CSRF") ?? null);
          return { status: 200, body: session(ROTATED) };
        },
      },
      [],
    );
    // Reload path: no CSRF in memory, provider token expired, cookie still live.
    const setUser = vi.fn();
    await restore.restoreBffSession({
      setUser,
      setSession: vi.fn(),
      setIsLoading: vi.fn(),
      fetchUserData: vi.fn(async () => undefined),
    });

    expect(setUser).toHaveBeenCalledWith(expect.objectContaining({ id: "user-1" }));
    expect(refreshHeaders).toEqual([CSRF]);
    expect(bff.getBffCsrfToken()).toBe(ROTATED);
  });

  it("finding 2: a live cookie with no session behind it ends signed-out after one CSRF read, without a loop", async () => {
    const { bff } = await loadBffModules();
    const seen: InternalAxiosRequestConfig[] = [];
    bff.bffHttp.defaults.adapter = fakeAdapter(
      {
        "GET /auth/web-session/status": { status: 401 },
        "GET /auth/web-session/csrf": { status: 401 },
      },
      seen,
    );

    expect(await bff.bffStatus()).toBeNull();
    expect(seen.map((config) => config.url)).toEqual([
      "/auth/web-session/status",
      "/auth/web-session/csrf",
    ]);
  });

  it("finding 3: a 403 from a stale CSRF value re-reads the session CSRF once and retries with it", async () => {
    const { bff, api } = await loadBffModules();
    bff.bffHttp.defaults.adapter = fakeAdapter(
      {
        "POST /auth/web-session/login": { status: 200, body: session(CSRF) },
        "GET /auth/web-session/csrf": { status: 200, body: enveloped({ csrfToken: FRESH }) },
      },
      [],
    );
    const sent: Array<string | null> = [];
    api.backendApi.defaults.adapter = fakeAdapter(
      {
        "POST /x": (config) => {
          // Snapshot now: the retry mutates the same config object.
          sent.push(headerOf(config, "X-BP-CSRF") ?? null);
          return headerOf(config, "X-BP-CSRF") === FRESH
            ? { status: 200, body: enveloped({ ok: true }) }
            : { status: 403 };
        },
      },
      [],
    );

    await bff.bffLogin("staff@school.example", "pw");
    const response = await api.backendApi.post("/x", {});

    expect(response.status).toBe(200);
    expect(sent).toEqual([CSRF, FRESH]);
  });

  it("finding 3: a 403 whose CSRF value did not change is not retried", async () => {
    const { bff, api } = await loadBffModules();
    bff.bffHttp.defaults.adapter = fakeAdapter(
      {
        "POST /auth/web-session/login": { status: 200, body: session(CSRF) },
        "GET /auth/web-session/csrf": { status: 200, body: enveloped({ csrfToken: CSRF }) },
      },
      [],
    );
    const seen: InternalAxiosRequestConfig[] = [];
    api.backendApi.defaults.adapter = fakeAdapter({ "POST /x": { status: 403 } }, seen);

    await bff.bffLogin("staff@school.example", "pw");
    await expect(api.backendApi.post("/x", {})).rejects.toThrow();
    expect(seen).toHaveLength(1);
  });

  it("finding 3: a retry that is refused again fails after exactly one CSRF re-read, even when the value keeps changing", async () => {
    const { bff, api } = await loadBffModules();
    // Every read returns a new value, so the "unchanged" guard never stops a loop.
    let reads = 0;
    bff.bffHttp.defaults.adapter = fakeAdapter(
      {
        "POST /auth/web-session/login": { status: 200, body: session(CSRF) },
        "GET /auth/web-session/csrf": () => {
          reads += 1;
          return { status: 200, body: enveloped({ csrfToken: `${reads}`.padEnd(43, "D") }) };
        },
      },
      [],
    );
    const seen: InternalAxiosRequestConfig[] = [];
    const refused = fakeAdapter({ "POST /x": { status: 403 } }, seen);
    api.backendApi.defaults.adapter = async (config) => {
      // Bounded test harness: a regression would loop here, so cap it.
      if (seen.length > 5) throw new Error("retry loop: more than 5 attempts");
      return refused(config);
    };

    await bff.bffLogin("staff@school.example", "pw");
    await expect(api.backendApi.post("/x", {})).rejects.toThrow();
    expect(seen).toHaveLength(2);
    expect(reads).toBe(1);
  });

  it("finding 3: a rotation is announced to sibling tabs with no token in the message", async () => {
    const { bff } = await loadBffModules();
    const messages: unknown[] = [];
    const listener = new BroadcastChannel("brightpath-bff-session");
    listener.onmessage = (event) => messages.push(event.data);
    bff.bffHttp.defaults.adapter = fakeAdapter(
      {
        "POST /auth/web-session/login": { status: 200, body: session(CSRF) },
        "POST /auth/web-session/refresh": { status: 200, body: session(ROTATED) },
      },
      [],
    );

    await bff.bffLogin("staff@school.example", "pw");
    expect(await bff.bffRefresh()).toBe(true);
    await tick();
    listener.close();

    expect(messages).toContainEqual({ type: "changed" });
    expect(JSON.stringify(messages)).not.toContain(ROTATED);
    expect(JSON.stringify(messages)).not.toContain(CSRF);
  });

  it("finding 3: a sibling tab's change makes this tab re-read its session CSRF, without rotating", async () => {
    const { bff } = await loadBffModules();
    const seen: InternalAxiosRequestConfig[] = [];
    bff.bffHttp.defaults.adapter = fakeAdapter(
      {
        "POST /auth/web-session/login": { status: 200, body: session(CSRF) },
        "GET /auth/web-session/status": { status: 200, body: session(ROTATED) },
      },
      seen,
    );
    await bff.bffLogin("staff@school.example", "pw");
    const sibling = new BroadcastChannel("brightpath-bff-session");
    sibling.postMessage({ type: "changed" });
    await tick();
    sibling.close();

    expect(bff.getBffCsrfToken()).toBe(ROTATED);
    expect(seen.map((config) => config.url)).toEqual([
      "/auth/web-session/login",
      "/auth/web-session/status",
    ]);
  });
});
