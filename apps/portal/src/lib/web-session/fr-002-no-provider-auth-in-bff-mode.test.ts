/**
 * Feature 42 FR-002 (AC BP-BLUEPRINT-0112-AC-001): in BFF mode no portal auth
 * code path calls provider Auth (signInWithOAuth, signInWithPassword,
 * refreshSession, signOut, MFA, getUser/getSession, resetPasswordForEmail),
 * the OAuth buttons are gone and GoogleSSOSetup has no signInWithOAuth call.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { answerBodyOf, isStatusUrl, statusBodyOf } from "@/lib/web-session/bff-preprincipal-wire.fixture";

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
  // ADR-007 §7: sign-in and refresh answer the reference and the CSRF value; status answers the principal.
  const status = { success: true, data: statusBodyOf({ ...PRINCIPAL, assurance: "aal1", mfaRequired: false }, CSRF) };
  const answer = { success: true, data: answerBodyOf(PRINCIPAL, CSRF) };
  return vi.fn(async (url: string) => {
    if (url.endsWith("/logout")) return new Response(null, { status: 204 });
    return new Response(JSON.stringify(isStatusUrl(url) ? status : answer), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  });
}

describe("FR-002 no provider Auth in BFF-mode portal code", () => {
  beforeEach(async () => {
    const { __resetWebSessionForTests } = await import("@/lib/api/auth/web-session");
    __resetWebSessionForTests();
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
    await expect(signInWithOAuth("google")).rejects.toThrow("This option is not available.");
  });

  it("sign-in, sign-out, sign-up and recovery dispatch to NestJS, never to provider Auth", async () => {
    const { signInUser, signOutUser, signUpUser } = await import("@/contexts/auth-helpers");

    await expect(signInUser("staff@school.test", "correct horse")).resolves.toEqual({ error: null });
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
    await expect(requestPasswordRecovery("staff@school.test")).resolves.toEqual({ ok: true });

    const calls = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls;
    const urls = calls.map((c) => c[0] as string);
    expect(urls).toContain("/api/v1/auth/web-session/login");
    expect(urls).toContain("/api/v1/auth/web-session/logout");
    expect(urls.some((url) => url.includes("/recovery/start"))).toBe(true);
    for (const call of calls) {
      const headers = ((call[1] as RequestInit | undefined)?.headers ?? {}) as Record<string, string>;
      expect(Object.keys(headers).map((h) => h.toLowerCase())).not.toContain("authorization");
    }
    expect(authAccess).toEqual([]);
  });

  it("every retained provider wrapper refuses before touching the provider", async () => {
    const service = await import("@/lib/auth/authService");
    await expect(service.getSession()).resolves.toBeNull();
    await expect(service.exchangeCodeForSession("code")).rejects.toThrow(service.AUTH_OPERATION_DISABLED);
    await expect(service.updatePassword("pw")).rejects.toThrow(service.AUTH_OPERATION_DISABLED);
    await expect(service.signUp({ email: "a@b.test", password: "pw" })).rejects.toThrow(service.AUTH_OPERATION_DISABLED);
    expect(authAccess).toEqual([]);
  });

  it("production defaults to BFF and never restores a persisted browser session", async () => {
    const { resolvePortalSessionMode } = await import("./session-mode");
    expect(resolvePortalSessionMode({ production: true })).toBe("bff");
    expect(resolvePortalSessionMode({ production: true, mode: "legacy" })).toBe("bff");
    expect(resolvePortalSessionMode({ production: true, mode: "bff" })).toBe("bff");
  });
});
