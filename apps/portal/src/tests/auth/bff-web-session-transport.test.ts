/**
 * ADR-005 portal transport behaviour (M2 acceptance points 2-4 and the
 * API-before-SPA routing guard). The real transport, client interceptors,
 * restore and sign-in helpers run; only the HTTP adapter is replaced.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  AxiosError,
  AxiosHeaders,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const CSRF = "A".repeat(43);
const ROTATED_CSRF = "B".repeat(43);
const PROVIDER_CANARY = "eyJhbGciOiJIUzI1NiJ9.canary-payload.canary-signature";
const JWT_SHAPE = /eyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}/;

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

async function loadBffModules() {
  vi.resetModules();
  vi.stubEnv("VITE_BFF_WEB_SESSION", "true");
  const bff = await import("@/lib/auth/bff-web-session");
  const api = await import("@/lib/api/backend-api-client");
  const restore = await import("@/contexts/bff-session-restore");
  const authHelpers = await import("@/contexts/auth-helpers");
  const { RateLimiter } = await import("@/lib/rate-limiter");
  return { bff, api, restore, authHelpers, RateLimiter };
}

describe("ADR-005 BFF portal transport", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("switch: only the literal 'false' turns the BFF transport off", async () => {
    const { bff } = await loadBffModules();
    expect(bff.isBffWebSessionEnabled()).toBe(true);
    vi.stubEnv("VITE_BFF_WEB_SESSION", "false");
    expect(bff.isBffWebSessionEnabled()).toBe(false);
  });

  it("AC2: the API client sends credentials and the CSRF header, never a bearer", async () => {
    const { bff, api } = await loadBffModules();
    const bffSeen: InternalAxiosRequestConfig[] = [];
    const apiSeen: InternalAxiosRequestConfig[] = [];
    bff.bffHttp.defaults.adapter = fakeAdapter(
      { "POST /auth/web-session/login": { status: 200, body: session(CSRF) } },
      bffSeen,
    );
    api.backendApi.defaults.adapter = fakeAdapter(
      {
        "GET /users/me/profile": { status: 200, body: enveloped({ id: "user-1" }) },
        "POST /auth/session/login": { status: 200, body: enveloped({}) },
      },
      apiSeen,
    );

    await bff.bffLogin("staff@school.example", "pw");
    await api.backendApi.get("/users/me/profile");
    await api.backendApi.post("/auth/session/login");

    expect(apiSeen).toHaveLength(2);
    for (const config of apiSeen) {
      expect(config.withCredentials).toBe(true);
      expect(config.baseURL).toBe("/api/v1");
      expect(AxiosHeaders.from(config.headers).has("Authorization")).toBe(false);
    }
    const unsafe = apiSeen.find((config) => config.url === "/auth/session/login");
    expect(unsafe).toBeDefined();
    expect(AxiosHeaders.from(unsafe!.headers).get("X-BP-CSRF")).toBe(CSRF);
  });

  it("AC3: login and session restore write no provider-token-shaped value to web storage", async () => {
    localStorage.setItem(
      "sb-test-project-auth-token",
      JSON.stringify({ access_token: PROVIDER_CANARY }),
    );
    const { bff, api, restore, authHelpers, RateLimiter } = await loadBffModules();
    // The pre-BFF persisted Supabase session is purged when the transport loads.
    expect(localStorage.getItem("sb-test-project-auth-token")).toBeNull();

    const setItem = vi.spyOn(Storage.prototype, "setItem");
    const loginSeen: InternalAxiosRequestConfig[] = [];
    bff.bffHttp.defaults.adapter = fakeAdapter(
      {
        "POST /auth/web-session/login": {
          status: 200,
          body: enveloped({ principal, csrfToken: CSRF, access_token: PROVIDER_CANARY }),
        },
        "GET /auth/web-session/status": { status: 200, body: session(CSRF) },
      },
      loginSeen,
    );
    api.backendApi.defaults.adapter = fakeAdapter(
      { "POST /auth/session/login": { status: 200, body: enveloped({}) } },
      [],
    );

    const result = await authHelpers.signInUser(
      "staff@school.example",
      "pw",
      new RateLimiter("bff-transport-test", 5, 60_000),
    );
    const setUser = vi.fn();
    await restore.restoreBffSession({
      setUser,
      setSession: vi.fn(),
      setIsLoading: vi.fn(),
      fetchUserData: vi.fn(async () => undefined),
    });

    expect(loginSeen.map((config) => config.url)).toEqual([
      "/auth/web-session/login",
      "/auth/web-session/status",
    ]);
    expect(result.error).toBeNull();
    expect(setUser).toHaveBeenCalledWith(expect.objectContaining({ id: "user-1" }));
    const writes = setItem.mock.calls.map(([key, value]) => `${key}=${value}`);
    for (const write of writes) {
      expect(write).not.toMatch(JWT_SHAPE);
      expect(write).not.toContain("canary");
      expect(write).not.toMatch(/^sb-.*-auth-token/);
    }
  });

  it("AC4: a 401 that cannot be refreshed routes to sign-in exactly once, without a loop", async () => {
    const { bff, api } = await loadBffModules();
    const navigate = vi.fn();
    bff.__setBffSignInNavigatorForTests(navigate);
    const seen: InternalAxiosRequestConfig[] = [];
    bff.bffHttp.defaults.adapter = fakeAdapter(
      {
        "POST /auth/web-session/login": { status: 200, body: session(CSRF) },
        "POST /auth/web-session/refresh": { status: 401 },
      },
      [],
    );
    api.backendApi.defaults.adapter = fakeAdapter(
      { "GET /a": { status: 401 }, "GET /b": { status: 401 } },
      seen,
    );

    await bff.bffLogin("staff@school.example", "pw");
    await Promise.allSettled([
      api.backendApi.get("/a"),
      api.backendApi.get("/b"),
      api.backendApi.get("/a"),
    ]);

    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith("/auth");
    expect(seen.map((config) => config.url)).toEqual(["/a", "/b", "/a"]);
  });

  it("AC4: a 401 refreshes the cookie session once and retries with the rotated CSRF value", async () => {
    const { bff, api } = await loadBffModules();
    const navigate = vi.fn();
    bff.__setBffSignInNavigatorForTests(navigate);
    let attempts = 0;
    const seen: InternalAxiosRequestConfig[] = [];
    bff.bffHttp.defaults.adapter = fakeAdapter(
      {
        "POST /auth/web-session/login": { status: 200, body: session(CSRF) },
        "POST /auth/web-session/refresh": { status: 200, body: session(ROTATED_CSRF) },
      },
      [],
    );
    api.backendApi.defaults.adapter = fakeAdapter(
      {
        "POST /x": () => {
          attempts += 1;
          return attempts === 1 ? { status: 401 } : { status: 200, body: enveloped({ ok: true }) };
        },
      },
      seen,
    );

    await bff.bffLogin("staff@school.example", "pw");
    const response = await api.backendApi.post("/x", {});

    expect(response.status).toBe(200);
    expect(seen).toHaveLength(2);
    expect(AxiosHeaders.from(seen[0].headers).get("X-BP-CSRF")).toBe(CSRF);
    expect(AxiosHeaders.from(seen[1].headers).get("X-BP-CSRF")).toBe(ROTATED_CSRF);
    expect(navigate).not.toHaveBeenCalled();
  });

  it("logout revokes with the session CSRF value and clears it from memory", async () => {
    const { bff } = await loadBffModules();
    const seen: InternalAxiosRequestConfig[] = [];
    bff.bffHttp.defaults.adapter = fakeAdapter(
      {
        "POST /auth/web-session/login": { status: 200, body: session(CSRF) },
        "POST /auth/web-session/logout": { status: 204 },
      },
      seen,
    );

    await bff.bffLogin("staff@school.example", "pw");
    expect(bff.getBffCsrfToken()).toBe(CSRF);
    await bff.bffLogout();

    expect(AxiosHeaders.from(seen[1].headers).get("X-BP-CSRF")).toBe(CSRF);
    expect(bff.getBffCsrfToken()).toBeNull();
  });

  it("AC10 routing: the /api rewrite precedes the SPA fallback in vercel.json", () => {
    const vercel = JSON.parse(
      readFileSync(fileURLToPath(new URL("../../../vercel.json", import.meta.url)), "utf8"),
    ) as { rewrites: Array<{ source: string; destination: string }> };
    const apiIndex = vercel.rewrites.findIndex((rule) => rule.source === "/api/:path*");
    const spaIndex = vercel.rewrites.findIndex((rule) => rule.source === "/(.*)");
    expect(apiIndex).toBeGreaterThanOrEqual(0);
    expect(spaIndex).toBeGreaterThan(apiIndex);
    expect(vercel.rewrites[apiIndex].destination).toBe(
      "https://brightpath-backend-delta.vercel.app/api/:path*",
    );
  });
});
