/**
 * ADR-005 / BP-TENANT-PROVISION-001: the school-admin sign-up page and its hook
 * must not reach supabase.auth under the BFF. Mutation proof: removing the
 * page guard fails the message assertion; removing the hook guard fails the
 * signUp / signInWithOAuth "not called" assertions (the form data is asserted
 * valid first, so validation cannot be what stops the call).
 */
import type { FormEvent } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, renderHook, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import SchoolAdminSignup from "@/pages/SchoolAdminSignup";
import { useSchoolAdminSignup } from "@/pages/hooks/useSchoolAdminSignup";
import { validateSignupForm, type SignupFormData } from "@/pages/hooks/useSchoolAdminSignup/schema";
import { SELF_SERVE_SIGNUP_UNAVAILABLE_MESSAGE } from "@/lib/auth/self-serve-signup";

const { supabaseAuth, toastMock } = vi.hoisted(() => ({
  supabaseAuth: {
    signUp: vi.fn(),
    signInWithPassword: vi.fn(),
    signInWithOAuth: vi.fn(),
    getSession: vi.fn(),
  },
  toastMock: vi.fn(),
}));

vi.mock("@/lib/auth/supabase-client", () => ({ supabase: { auth: supabaseAuth } }));
vi.mock("@/hooks/useToast", () => ({ useToast: () => ({ toast: toastMock }) }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ refreshUserData: vi.fn() }) }));
vi.mock("@/hooks/useSetup", () => ({
  useInitializeTenant: () => ({ mutateAsync: vi.fn() }),
  useInitializeGroupTenant: () => ({ mutateAsync: vi.fn() }),
}));
vi.mock("@/components/admin/CleanupTestUsers", () => ({ CleanupTestUsers: () => null }));

const validForm: SignupFormData = {
  fullName: "Ada Admin",
  email: "admin@school.test",
  password: "Correct-Horse-9!battery",
  schoolName: "Test School",
  schoolLevel: "primary",
  country: "KE",
  acceptedTerms: true,
};

function noSupabaseAuthCall(): void {
  expect(supabaseAuth.signUp).not.toHaveBeenCalled();
  expect(supabaseAuth.signInWithPassword).not.toHaveBeenCalled();
  expect(supabaseAuth.signInWithOAuth).not.toHaveBeenCalled();
  expect(supabaseAuth.getSession).not.toHaveBeenCalled();
}

describe("SchoolAdminSignup page under the BFF session", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("VITE_BFF_WEB_SESSION", "true");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("shows the V1 sign-in message instead of the sign-up form, with no provider call", () => {
    render(
      <MemoryRouter>
        <SchoolAdminSignup />
      </MemoryRouter>,
    );

    expect(screen.getByText("Sign-up is not available")).toBeTruthy();
    expect(screen.getByText(SELF_SERVE_SIGNUP_UNAVAILABLE_MESSAGE)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Sign in" }).getAttribute("href")).toBe("/auth");
    expect(screen.queryByText(/create my school/i)).toBeNull();
    noSupabaseAuthCall();
  });
});

describe("useSchoolAdminSignup under the BFF session", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("handleSignup refuses a valid form with no supabase.auth.signUp call", async () => {
    vi.stubEnv("VITE_BFF_WEB_SESSION", "true");
    const { result } = renderHook(() => useSchoolAdminSignup(), {
      wrapper: MemoryRouter,
    });
    act(() => result.current.setFormData(validForm));
    expect(validateSignupForm(validForm).valid).toBe(true);

    await act(async () => {
      await result.current.handleSignup({ preventDefault: vi.fn() } as FormEvent);
    });

    expect(toastMock).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Sign-up unavailable", description: SELF_SERVE_SIGNUP_UNAVAILABLE_MESSAGE }),
    );
    noSupabaseAuthCall();
  });

  it("handleSocialSignup refuses before supabase.auth.signInWithOAuth", async () => {
    vi.stubEnv("VITE_BFF_WEB_SESSION", "true");
    const { result } = renderHook(() => useSchoolAdminSignup(), {
      wrapper: MemoryRouter,
    });

    await act(async () => {
      await result.current.handleSocialSignup("google");
    });

    expect(toastMock).toHaveBeenCalledWith(expect.objectContaining({ title: "Sign-up unavailable" }));
    noSupabaseAuthCall();
  });

  it("keeps the legacy provider sign-up when the BFF is disabled", async () => {
    vi.stubEnv("VITE_BFF_WEB_SESSION", "false");
    supabaseAuth.signUp.mockResolvedValueOnce({
      data: { user: null, session: null },
      error: { message: "legacy provider refused", status: 500, name: "AuthApiError" },
    } as never);
    const { result } = renderHook(() => useSchoolAdminSignup(), {
      wrapper: MemoryRouter,
    });
    act(() => result.current.setFormData(validForm));

    await act(async () => {
      await result.current.handleSignup({ preventDefault: vi.fn() } as FormEvent);
    });

    expect(supabaseAuth.signUp).toHaveBeenCalledTimes(1);
  });
});
