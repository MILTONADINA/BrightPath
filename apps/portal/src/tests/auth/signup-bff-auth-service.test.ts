/**
 * ADR-005 / BP-TENANT-PROVISION-001: lib/auth/authService.signUp must not reach
 * the provider under the BFF. Mutation proof: removing the isSelfServeSignupDisabled()
 * guard makes the BFF-on case fail on the supabase.auth.signUp assertion.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { signUp } from "@/lib/auth/authService";
import { supabase } from "@/lib/auth/supabase-client";
import { SELF_SERVE_SIGNUP_UNAVAILABLE_MESSAGE } from "@/lib/auth/self-serve-signup";

describe("lib/auth/authService.signUp under the BFF session", () => {
  beforeEach(() => {
    vi.mocked(supabase.auth.signUp).mockClear();
    vi.mocked(supabase.auth.signInWithPassword).mockClear();
    vi.mocked(supabase.auth.getSession).mockClear();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("rejects with the V1 message without calling any supabase.auth sign-up or session method", async () => {
    vi.stubEnv("VITE_BFF_WEB_SESSION", "true");

    await expect(
      signUp({ email: "admin@school.test", password: "Correct-Horse-9-battery", fullName: "Ada Admin" }),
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
      signUp({ email: "admin@school.test", password: "Correct-Horse-9-battery", fullName: "Ada Admin" }),
    ).rejects.toThrow("legacy provider refused");
    expect(supabase.auth.signUp).toHaveBeenCalledTimes(1);
  });
});
