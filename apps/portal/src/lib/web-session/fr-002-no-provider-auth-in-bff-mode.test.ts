/**
 * Feature 42 FR-002 (AC BP-BLUEPRINT-0112-AC-001): in BFF mode no portal auth
 * code path calls provider Auth (signInWithOAuth, signInWithPassword,
 * refreshSession, signOut, MFA, getUser/getSession, resetPasswordForEmail),
 * the OAuth buttons are gone and GoogleSSOSetup has no signInWithOAuth call.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const SRC = resolve(__dirname, "../..");

/** Records every touch of `supabase.auth`; any access fails the test. */
const authAccess: string[] = vi.hoisted(() => []);

vi.mock("@/lib/auth/supabase-client", () => ({
  supabase: new Proxy(
    {},
    {
      get(_target, prop) {
        if (prop === "auth") authAccess.push("auth");
        return new Proxy(() => undefined, {
          get(_t, inner) {
            authAccess.push(`${String(prop)}.${String(inner)}`);
            return () => {
              throw new Error("provider call in BFF mode");
            };
          },
        });
      },
    },
  ),
}));
vi.mock("@/lib/api/backendApi", () => ({ backendApi: { post: vi.fn(), get: vi.fn() } }));
vi.mock("@/lib/auth/securityAuditLogger", () => ({
  logLoginFailure: vi.fn(async () => undefined),
  logLogout: vi.fn(async () => undefined),
}));

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
}

const PROVIDER_AUTH = /\bsupabase\s*\.\s*auth\b|signInWithOAuth\s*\(|signInWithPassword\s*\(|refreshSession\s*\(|\.mfa\s*\./;
const PROVIDER_IMPORT = /from\s+["']@\/(lib\/auth\/supabase-client|integrations\/supabase\/client)["']/;

function source(relative: string): string {
  return stripComments(readFileSync(join(SRC, relative), "utf8"));
}

const PRINCIPAL = { userId: "20000000-0000-4000-8000-000000000001", tenantId: null, role: "teacher", mustChangePassword: false };
const CSRF = "A".repeat(43);

function fakeFetch() {
  return vi.fn(async (url: string) => {
    if (url.endsWith("/login") || url.endsWith("/status")) {
      return { status: 200, json: async () => ({ principal: PRINCIPAL, csrfToken: CSRF }) } as Response;
    }
    return { status: 204, json: async () => null } as Response;
  });
}

describe("FR-002 no provider Auth in BFF-mode portal code", () => {
  beforeEach(() => {
    authAccess.length = 0;
    vi.stubEnv("VITE_PORTAL_SESSION_MODE", "bff");
    vi.stubGlobal("fetch", fakeFetch());
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("the BFF session module imports no Supabase client and calls no provider Auth", () => {
    const dir = join(SRC, "lib/web-session");
    const files = readdirSync(dir).filter((f) => /\.(ts|tsx)$/.test(f) && !/\.test\.(ts|tsx)$/.test(f));
    expect(files.length).toBeGreaterThan(5);
    for (const file of files) {
      const code = source(`lib/web-session/${file}`);
      expect({ file, hit: PROVIDER_IMPORT.test(code) }).toEqual({ file, hit: false });
      expect({ file, hit: PROVIDER_AUTH.test(code) }).toEqual({ file, hit: false });
    }
  });

  it("OAuth buttons and the GoogleSSOSetup signInWithOAuth call are removed", () => {
    for (const file of ["components/auth/SocialLoginButtons.tsx", "pages/integrations/GoogleSSOSetup.tsx"]) {
      const code = source(file);
      expect(PROVIDER_IMPORT.test(code)).toBe(false);
      expect(PROVIDER_AUTH.test(code)).toBe(false);
    }
    expect(source("pages/Auth.tsx")).not.toMatch(/SocialLoginButtons|supabase/);
  });

  it("OAuth is off in every mode (OWNER-IDENTITY-001)", async () => {
    vi.stubEnv("VITE_OAUTH_PROVIDERS", "google,azure");
    const { getEnabledOAuthProviders, hasOAuthProviders } = await import("@/lib/auth/oauthProviders");
    expect(getEnabledOAuthProviders()).toEqual([]);
    expect(hasOAuthProviders()).toBe(false);
    const { signInWithOAuth } = await import("@/lib/auth/authService");
    await expect(signInWithOAuth("google")).rejects.toThrow(/turned off/);
  });

  it("sign-in, sign-out, sign-up and recovery dispatch to NestJS, never to provider Auth", async () => {
    const { signInUser, signOutUser, signUpUser } = await import("@/contexts/auth-helpers");
    const { RateLimiter } = await import("@/lib/rate-limiter");
    const limiter = new RateLimiter("fr-002", 5, 60_000);

    await expect(signInUser("staff@school.test", "correct horse", limiter)).resolves.toEqual({ error: null });
    await signOutUser(PRINCIPAL.userId);
    const signup = await signUpUser("a@b.test", "pw", "A", {
      schoolName: "S",
      countryCode: "KE",
      currency: "KES",
      schoolType: "primary",
    });
    expect(signup.error?.message).toMatch(/invitation/);

    const { loginWithUsernameOrEmail } = await import("@/lib/auth/usernameAuth");
    await expect(loginWithUsernameOrEmail("staff@school.test", "pw")).resolves.toMatchObject({ success: true });

    const { requestPasswordRecovery } = await import("@/lib/auth/password-recovery-request");
    await expect(requestPasswordRecovery("staff@school.test")).resolves.toMatchObject({ ok: false });

    const calls = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[0] as string);
    expect(calls).toContain("/api/v1/auth/web-session/login");
    expect(calls).toContain("/api/v1/auth/web-session/logout");
    expect(authAccess).toEqual([]);
  });

  it("every retained provider wrapper refuses before touching the provider", async () => {
    const service = await import("@/lib/auth/authService");
    await expect(service.signInWithPassword("a@b.test", "pw")).rejects.toBeInstanceOf(service.ProviderAuthForbiddenError);
    await expect(service.getSession()).rejects.toBeInstanceOf(service.ProviderAuthForbiddenError);
    await expect(service.resetPasswordForEmail("a@b.test")).rejects.toBeInstanceOf(service.ProviderAuthForbiddenError);
    await expect(service.exchangeCodeForSession("code")).rejects.toBeInstanceOf(service.ProviderAuthForbiddenError);
    expect(authAccess).toEqual([]);
  });

  it("production without BFF is auth-unavailable, never the persisted browser session", async () => {
    const { resolvePortalSessionMode } = await import("./session-mode");
    expect(resolvePortalSessionMode({ production: true })).toBe("unavailable");
    expect(resolvePortalSessionMode({ production: true, mode: "legacy" })).toBe("unavailable");
    expect(resolvePortalSessionMode({ production: true, mode: "bff" })).toBe("bff");
  });
});
