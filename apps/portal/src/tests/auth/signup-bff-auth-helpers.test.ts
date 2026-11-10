/**
 * ADR-005 / BP-TENANT-PROVISION-001: under the BFF no self-serve sign-up may
 * reach the Supabase provider. signUpUser is the sign-up entry point that
 * AuthContext.signUp delegates to. Mutation proof: removing the
 * isSelfServeSignupDisabled() guard in contexts/auth-helpers.ts makes the
 * BFF-on case fail on the supabase.auth.signUp assertion.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { signUpUser } from "@/contexts/auth-helpers";
import type { TenantSetupData } from "@/contexts/auth-types";
import { supabase } from "@/lib/auth/supabase-client";
import { SELF_SERVE_SIGNUP_UNAVAILABLE_MESSAGE } from "@/lib/auth/self-serve-signup";

const tenantData: TenantSetupData = {
  schoolName: "Test School",
  countryCode: "KE",
  currency: "KES",
  schoolType: "primary",
};

describe("signUpUser under the BFF session", () => {
  beforeEach(() => {
    vi.mocked(supabase.auth.signUp).mockClear();
    vi.mocked(supabase.auth.signInWithPassword).mockClear();
    vi.mocked(supabase.auth.getSession).mockClear();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("refuses with the V1 message and never calls supabase.auth.signUp/signInWithPassword/getSession", async () => {
    vi.stubEnv("VITE_BFF_WEB_SESSION", "true");

    const result = await signUpUser("admin@school.test", "Correct-Horse-9-battery", "Ada Admin", tenantData);

    expect(result.error?.message).toBe(SELF_SERVE_SIGNUP_UNAVAILABLE_MESSAGE);
    expect(supabase.auth.signUp).not.toHaveBeenCalled();
    expect(supabase.auth.signInWithPassword).not.toHaveBeenCalled();
    expect(supabase.auth.getSession).not.toHaveBeenCalled();
  });

  it("keeps the legacy Supabase sign-up when the BFF is disabled", async () => {
    vi.stubEnv("VITE_BFF_WEB_SESSION", "false");
    vi.mocked(supabase.auth.signUp).mockResolvedValueOnce({
      data: { user: null, session: null },
      error: { message: "legacy provider refused", status: 500, name: "AuthApiError" },
    } as never);

    const result = await signUpUser("admin@school.test", "Correct-Horse-9-battery", "Ada Admin", tenantData);

    expect(supabase.auth.signUp).toHaveBeenCalledTimes(1);
    expect(result.error?.message).toBe("legacy provider refused");
  });
});
