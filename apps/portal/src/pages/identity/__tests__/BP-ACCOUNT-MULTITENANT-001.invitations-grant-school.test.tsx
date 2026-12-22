/**
 * BP-ACCOUNT-MULTITENANT-001 / ADR-006 (feature-21 FR-007, FR-015): the
 * invitation page lists the schools the auth context is server-authorized at
 * (profile school or GET /auth/roles `grant_schools`), so a grant-only school
 * administrator can invite under a release profile where GET /identity/contexts
 * is unavailable. With no school it keeps its existing empty-state copy.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthContext } from "@/lib/auth/auth-context-object";
import type { AuthContextType } from "@/contexts/auth-types";
import { IDENTITY_COPY } from "@/components/identity/identity-copy";

const h = vi.hoisted(() => ({ listContexts: vi.fn() }));
vi.mock("@/hooks/useOnlineStatus", () => ({ useOnlineStatus: () => true }));
vi.mock("@/hooks/useTenantConfig", () => ({
  useTenantConfig: () => ({ locale: { code: "en", timezone: "Africa/Lagos" } }),
}));
vi.mock("@/lib/api/identity/identity-api", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  listIdentityContexts: h.listContexts,
}));
vi.mock("../useInviteStaff", () => ({
  useInviteStaff: () => ({ submitting: false, result: null, submit: vi.fn(), submitConfirmed: vi.fn(), revoke: vi.fn() }),
}));

import IdentityInvitationsPage from "../IdentityInvitationsPage";

const SCHOOL_1 = "1a000000-0000-4000-8000-00000000001a";

function authWith(grantSchools: string[], isLoading = false): AuthContextType {
  const profile = { id: "u1", tenant_id: "t1", school_id: null, organization_id: null } as AuthContextType["profile"];
  return {
    user: null,
    session: null,
    profile,
    roles: [],
    grantSchools,
    isLoading,
    signUp: vi.fn(),
    signIn: vi.fn(),
    signOut: vi.fn(),
    refreshToken: vi.fn(),
    refreshUserData: vi.fn(async () => undefined),
    hasRole: () => false,
    hasAnyRole: () => false,
    hasPermission: () => false,
    getCurrentTenantId: () => "t1",
    getCurrentSchoolId: () => null,
    getCurrentOrganizationId: () => null,
    getCurrentUserRoles: () => [],
  };
}

function renderPage(auth: AuthContextType) {
  const wrap = (children: ReactNode) => (
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>
  );
  return render(wrap(<IdentityInvitationsPage />));
}

describe("BP-ACCOUNT-MULTITENANT-001 / ADR-006 invitation page school options", () => {
  beforeEach(() => {
    h.listContexts.mockReset();
    // GET /identity/contexts is not in the release profile.
    h.listContexts.mockRejectedValue(new Error("Not available"));
  });

  it("BP-ACCOUNT-MULTITENANT-001 / ADR-006 lists the grant school with contexts unavailable", async () => {
    renderPage(authWith([SCHOOL_1]));
    const option = await screen.findByRole("option", { name: new RegExp(SCHOOL_1.slice(-8)) });
    expect(option).toHaveValue(SCHOOL_1);
    expect(screen.queryByText(IDENTITY_COPY.invite.noSchools)).not.toBeInTheDocument();
    expect(h.listContexts).not.toHaveBeenCalled();
  });

  it("BP-ACCOUNT-MULTITENANT-001 / ADR-006 keeps the empty-state copy with no authorized school", async () => {
    renderPage(authWith([]));
    expect(await screen.findByText(IDENTITY_COPY.invite.noSchools)).toBeInTheDocument();
    expect(screen.queryByRole("option")).not.toBeInTheDocument();
  });
});
