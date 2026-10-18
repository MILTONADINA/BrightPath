import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import React from "react";
import { MemoryRouter } from "react-router-dom";

const state = vi.hoisted(() => ({
  auth: {
    profile: null as null | { id: string; tenant_id?: string | null },
    user: null as null | { id: string },
    isLoading: false,
  },
  pathname: "/admin/dashboard",
  navigate: vi.fn(),
}));

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => state.auth,
}));

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return {
    ...actual,
    useLocation: () => ({ pathname: state.pathname, search: "", hash: "", state: null, key: "test" }),
    useNavigate: () => state.navigate,
  };
});

vi.mock("@/components/shared/LoadingSpinner", () => ({
  LoadingSpinner: () => <div data-testid="loading-spinner" />,
}));

import { OnboardingGuard } from "@/components/auth/OnboardingGuard";

function renderGuard() {
  return render(
    <MemoryRouter>
      <OnboardingGuard><div>protected child</div></OnboardingGuard>
    </MemoryRouter>,
  );
}

describe("OnboardingGuard", () => {
  beforeEach(() => {
    state.auth = { profile: null, user: null, isLoading: false };
    state.pathname = "/admin/dashboard";
    state.navigate.mockReset();
  });

  it("redirects an unauthenticated request to auth with its return path", async () => {
    renderGuard();

    await waitFor(() => expect(state.navigate).toHaveBeenCalledWith(
      "/auth",
      { replace: true, state: { from: "/admin/dashboard" } },
    ));
  });

  it("admits an authenticated tenant member without redirecting", async () => {
    state.auth = {
      profile: { id: "user-a", tenant_id: "tenant-a" },
      user: { id: "user-a" },
      isLoading: false,
    };
    renderGuard();

    expect(screen.getByText("protected child")).toBeInTheDocument();
    await waitFor(() => expect(state.navigate).not.toHaveBeenCalled());
  });

  it("redirects an authenticated user without a tenant to setup", async () => {
    state.auth = {
      profile: { id: "user-a", tenant_id: null },
      user: { id: "user-a" },
      isLoading: false,
    };
    renderGuard();

    await waitFor(() => expect(state.navigate).toHaveBeenCalledWith(
      "/setup-required",
      { replace: true },
    ));
  });
});
