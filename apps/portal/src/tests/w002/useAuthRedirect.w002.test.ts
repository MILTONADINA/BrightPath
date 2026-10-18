import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  role: "",
}));

vi.mock("react-router-dom", () => ({
  useNavigate: () => mocks.navigate,
  useLocation: () => ({ state: null }),
}));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({
    user: { id: "W002-USER" },
    hasRole: (role: string) => role === mocks.role,
    isLoading: false,
    roles: [{ role: mocks.role }],
    profile: { id: "W002-USER", tenant_id: "W002-TENANT", onboarding_complete: true },
  }),
}));
vi.mock("@/hooks/useToast", () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock("@/lib/production-logger", () => ({
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { useAuthRedirect } from "@/hooks/useAuthRedirect";

describe("W002 assignable-role home redirects", () => {
  beforeEach(() => mocks.navigate.mockReset());

  it.each([
    ["university_bursar", "/finance/dashboard"],
    ["chief_instructor", "/tvet/instructor/dashboard"],
    ["instructor", "/tvet/instructor/dashboard"],
  ])("routes the %s alias to its advertised dashboard", async (role, destination) => {
    mocks.role = role;
    renderHook(() => useAuthRedirect());
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith(destination, { replace: true }));
    expect(mocks.navigate).not.toHaveBeenCalledWith("/admin/dashboard", expect.anything());
  });

  it.each([
    ["bursar", "/bursar/dashboard"],
    ["tvet_instructor", "/tvet/instructor/dashboard"],
  ])("preserves the base %s role redirect", async (role, destination) => {
    mocks.role = role;
    renderHook(() => useAuthRedirect());
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith(destination, { replace: true }));
  });
});
