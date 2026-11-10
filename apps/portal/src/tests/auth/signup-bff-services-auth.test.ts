/**
 * ADR-005 / BP-TENANT-PROVISION-001: lib/services/authService sign-up
 * (email and phone OTP) must not reach the provider under the BFF. Mutation
 * proof: removing either isSelfServeSignupDisabled() guard makes the matching
 * BFF-on case fail on its supabase.auth.signUp assertion.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { signUp, signUpWithPhone } from "@/lib/services/authService";
import { supabase } from "@/lib/auth/supabase-client";
import { SELF_SERVE_SIGNUP_UNAVAILABLE_MESSAGE } from "@/lib/auth/self-serve-signup";

describe("lib/services/authService sign-up under the BFF session", () => {
  beforeEach(() => {
    vi.mocked(supabase.auth.signUp).mockClear();
    vi.mocked(supabase.auth.signInWithPassword).mockClear();
    vi.mocked(supabase.auth.getSession).mockClear();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("signUp rejects with the V1 message and never calls supabase.auth", async () => {
    vi.stubEnv("VITE_BFF_WEB_SESSION", "true");

    await expect(
      signUp({ email: "admin@school.test", password: "Correct-Horse-9-battery" }),
    ).rejects.toThrow(SELF_SERVE_SIGNUP_UNAVAILABLE_MESSAGE);

    expect(supabase.auth.signUp).not.toHaveBeenCalled();
    expect(supabase.auth.signInWithPassword).not.toHaveBeenCalled();
    expect(supabase.auth.getSession).not.toHaveBeenCalled();
  });

  it("signUpWithPhone rejects with the V1 message and never calls supabase.auth", async () => {
    vi.stubEnv("VITE_BFF_WEB_SESSION", "true");

    await expect(
      signUpWithPhone({
        email: "parent@school.test",
        password: "Correct-Horse-9-battery",
        fullName: "Ada Parent",
        phone: "+254700000000",
      }),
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
      signUp({ email: "admin@school.test", password: "Correct-Horse-9-battery" }),
    ).rejects.toThrow("legacy provider refused");
    expect(supabase.auth.signUp).toHaveBeenCalledTimes(1);
  });
});
