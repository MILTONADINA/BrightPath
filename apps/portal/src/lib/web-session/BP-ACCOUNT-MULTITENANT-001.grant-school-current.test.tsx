/**
 * BP-ACCOUNT-MULTITENANT-001 / ADR-006 (feature-21 FR-015, FR-009): an invited,
 * grant-only staff member has no profile school. In BFF mode the current
 * school is profile.organization_id ?? profile.school_id ?? the ONE grant
 * school from GET /auth/roles `grant_schools`; several grant schools answer
 * null (the picker behaviour is unchanged), and a profile school always wins.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, act } from "@testing-library/react";
import { useContext } from "react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { AuthContextType } from "@/contexts/auth-types";

const h = vi.hoisted(() => ({
  load: vi.fn(),
  fakeClient: {
    subscribe: () => () => undefined,
    getState: () => ({ kind: "authenticated" }),
    bootstrap: vi.fn(async () => undefined),
    fenceFromDenial: vi.fn(async () => undefined),
  },
}));

vi.mock("./bff-session-client", () => ({ getBffSessionClient: () => h.fakeClient }));
vi.mock("./use-bff-session", () => ({
  useBffSessionState: () => ({
    kind: "authenticated",
    principal: { userId: "u1", tenantId: "t1", role: "authenticated", mustChangePassword: false },
  }),
}));
vi.mock("./bff-principal-data", () => ({ loadPrincipalData: h.load }));
vi.mock("./mfa-requirement", () => ({ clearMfaRequired: vi.fn(), markMfaRequired: vi.fn() }));
vi.mock("./local-private-state", () => ({ purgeLegacyProviderSession: vi.fn() }));

import { BffAuthProvider } from "./BffAuthProvider";
import { AuthContext } from "@/lib/auth/auth-context-object";

const SCHOOL_1 = "1a000000-0000-4000-8000-00000000001a";
const SCHOOL_2 = "1c000000-0000-4000-8000-00000000001c";
const PROFILE_SCHOOL = "1e000000-0000-4000-8000-00000000001e";

const noSchoolProfile = { id: "u1", tenant_id: "t1", school_id: null, organization_id: null };

async function mountProvider(): Promise<{ current: AuthContextType | undefined }> {
  const seen: { current: AuthContextType | undefined } = { current: undefined };
  function Probe() {
    seen.current = useContext(AuthContext);
    return null;
  }
  await act(async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <BffAuthProvider>
            <Probe />
          </BffAuthProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    );
  });
  return seen;
}

describe("BP-ACCOUNT-MULTITENANT-001 / ADR-006 grant-only staff current school", () => {
  beforeEach(() => h.load.mockReset());

  it("BP-ACCOUNT-MULTITENANT-001 / ADR-006 a single grant school becomes the current school", async () => {
    h.load.mockResolvedValue({ kind: "ok", profile: noSchoolProfile, roles: [], grantSchools: [SCHOOL_1] });
    const auth = await mountProvider();
    expect(auth.current?.isLoading).toBe(false);
    expect(auth.current?.getCurrentSchoolId()).toBe(SCHOOL_1);
    expect(auth.current?.getCurrentOrganizationId()).toBe(SCHOOL_1);
    expect(auth.current?.grantSchools).toEqual([SCHOOL_1]);
  });

  it("BP-ACCOUNT-MULTITENANT-001 / ADR-006 two grant schools answer no current school", async () => {
    h.load.mockResolvedValue({
      kind: "ok",
      profile: noSchoolProfile,
      roles: [],
      grantSchools: [SCHOOL_1, SCHOOL_2],
    });
    const auth = await mountProvider();
    expect(auth.current?.getCurrentSchoolId()).toBeNull();
    expect(auth.current?.getCurrentOrganizationId()).toBeNull();
  });

  it("BP-ACCOUNT-MULTITENANT-001 / ADR-006 the profile school wins over grant schools", async () => {
    h.load.mockResolvedValue({
      kind: "ok",
      profile: { ...noSchoolProfile, organization_id: PROFILE_SCHOOL },
      roles: [],
      grantSchools: [SCHOOL_1],
    });
    const auth = await mountProvider();
    expect(auth.current?.getCurrentSchoolId()).toBe(PROFILE_SCHOOL);
    expect(auth.current?.getCurrentOrganizationId()).toBe(PROFILE_SCHOOL);
  });

  it("BP-ACCOUNT-MULTITENANT-001 / ADR-006 isLoading covers the roles read and no grant school is current before it lands", async () => {
    let settle: (value: unknown) => void = () => undefined;
    h.load.mockReturnValue(new Promise((resolve) => (settle = resolve)));
    const auth = await mountProvider();
    expect(auth.current?.isLoading).toBe(true);
    expect(auth.current?.getCurrentSchoolId()).toBeNull();
    await act(async () => {
      settle({ kind: "ok", profile: noSchoolProfile, roles: [], grantSchools: [SCHOOL_1] });
    });
    expect(auth.current?.isLoading).toBe(false);
    expect(auth.current?.getCurrentSchoolId()).toBe(SCHOOL_1);
  });

  it("BP-ACCOUNT-MULTITENANT-001 / ADR-006 a failed read leaves no grant school current", async () => {
    h.load.mockResolvedValue({ kind: "unavailable" });
    const auth = await mountProvider();
    expect(auth.current?.getCurrentSchoolId()).toBeNull();
    expect(auth.current?.grantSchools).toEqual([]);
  });
});
