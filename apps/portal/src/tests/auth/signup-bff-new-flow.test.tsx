/**
 * ADR-005 / BP-TENANT-PROVISION-001: the NewSignupFlow page must not reach
 * supabase.auth under the BFF. Mutation proof: removing the render guard in
 * pages/NewSignupFlow.tsx makes the message assertion fail, because the sign-up
 * form then renders.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import NewSignupFlow from "@/pages/NewSignupFlow";
import { SELF_SERVE_SIGNUP_UNAVAILABLE_MESSAGE } from "@/lib/auth/self-serve-signup";

const { supabaseAuth } = vi.hoisted(() => ({
  supabaseAuth: {
    signUp: vi.fn(),
    signInWithPassword: vi.fn(),
    getSession: vi.fn(),
    updateUser: vi.fn(),
  },
}));

vi.mock("@/lib/auth/supabase-client", () => ({ supabase: { auth: supabaseAuth } }));
vi.mock("@/hooks/useToast", () => ({ useToast: () => ({ toast: vi.fn() }) }));

function renderFlow() {
  return render(
    <MemoryRouter>
      <NewSignupFlow />
    </MemoryRouter>,
  );
}

describe("NewSignupFlow under the BFF session", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("shows the V1 sign-in message in place of the form and never calls supabase.auth", () => {
    vi.stubEnv("VITE_BFF_WEB_SESSION", "true");

    renderFlow();

    expect(screen.getByText("Sign-up is not available")).toBeTruthy();
    expect(screen.getByText(SELF_SERVE_SIGNUP_UNAVAILABLE_MESSAGE)).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
    expect(supabaseAuth.signUp).not.toHaveBeenCalled();
    expect(supabaseAuth.signInWithPassword).not.toHaveBeenCalled();
    expect(supabaseAuth.getSession).not.toHaveBeenCalled();
    expect(supabaseAuth.updateUser).not.toHaveBeenCalled();
  });

  it("renders the sign-up form, not the refusal, when the BFF is disabled", () => {
    vi.stubEnv("VITE_BFF_WEB_SESSION", "false");

    renderFlow();

    expect(screen.queryByText("Sign-up is not available")).toBeNull();
    expect(supabaseAuth.signUp).not.toHaveBeenCalled();
  });
});
