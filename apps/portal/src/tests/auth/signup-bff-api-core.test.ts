/**
 * ADR-005 / BP-TENANT-PROVISION-001: lib/api/auth/core.signUpWithEmail must not
 * reach the provider under the BFF. Mutation proof: removing the
 * isSelfServeSignupDisabled() guard makes the BFF-on case fail on the
 * supabase.auth.signUp assertion.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { signUpWithEmail } from "@/lib/api/auth/core";
import { supabase } from "@/lib/auth/supabase-client";
import { SELF_SERVE_SIGNUP_UNAVAILABLE_MESSAGE } from "@/lib/auth/self-serve-signup";

describe("lib/api/auth/core.signUpWithEmail under the BFF session", () => {
  beforeEach(() => {
    vi.mocked(supabase.auth.signUp).mockClear();
    vi.mocked(supabase.auth.signInWithPassword).mockClear();
    vi.mocked(supabase.auth.getSession).mockClear();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("rejects with the V1 message and never calls supabase.auth sign-up or session methods", async () => {
    vi.stubEnv("VITE_BFF_WEB_SESSION", "true");

    await expect(
      signUpWithEmail(
        "admin@school.test",
        "Correct-Horse-9-battery",
        "Ada Admin",
        "Ada",
        "Admin",
        "standalone",
        "Test School",
        "primary",
        "KE",
      ),
    ).rejects.toThrow(SELF_SERVE_SIGNUP_UNAVAILABLE_MESSAGE);

    expect(supabase.auth.signUp).not.toHaveBeenCalled();
    expect(supabase.auth.signInWithPassword).not.toHaveBeenCalled();
    expect(supabase.auth.getSession).not.toHaveBeenCalled();
  });

  it("keeps the legacy provider sign-up when the BFF is disabled", async () => {
    vi.stubEnv("VITE_BFF_WEB_SESSION", "false");
    vi.mocked(supabase.auth.signUp).mockResolvedValueOnce({
      data: { user: null, session: null },
      error: { message: "legacy provider refused", status: 500, name: "AuthApiError" },
    } as never);

    await expect(
      signUpWithEmail("admin@school.test", "Correct-Horse-9-battery", "Ada Admin", "Ada", "Admin", null),
    ).rejects.toThrow("legacy provider refused");
    expect(supabase.auth.signUp).toHaveBeenCalledTimes(1);
  });
});
