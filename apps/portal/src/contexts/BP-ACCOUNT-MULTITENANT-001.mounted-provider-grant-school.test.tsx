/**
 * BP-ACCOUNT-MULTITENANT-001 / ADR-006 (feature-21 FR-015, FR-009): the
 * provider the portal actually mounts (AuthProvider -> CookieAuthProvider in
 * every live session mode) gives an invited, grant-only staff member their ONE
 * grant school as the current school.
 *
 * Only the session lifecycle and the profile/roles loader are replaced; the
 * test drives the exact setters AuthProvider hands the loader, so it fails if
 * the provider stops wiring grant schools through (dev staging run-095254 and
 * run-101221 showed "No school is selected" while #766's grant-school tests,
 * which exercised the never-mounted BffAuthProvider path, passed).
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, act } from "@testing-library/react";
import { useContext, type ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { AuthContextType, Profile, UserRole } from "./auth-types";

interface LoaderCallbacks {
  setProfile: (profile: Profile | null) => void;
  setRoles: (roles: UserRole[]) => void;
  setGrantSchools?: (schoolIds: string[]) => void;
}

const h = vi.hoisted(() => ({ callbacks: null as LoaderCallbacks | null }));

vi.mock("@/lib/web-session/session-mode", () => ({ getPortalSessionMode: () => "bff" }));
vi.mock("@/components/web-session/useStepUp", () => ({
  StepUpProvider: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("./useSessionManager", () => ({
  useSessionManager: () => ({ createSafetyTimeout: () => () => undefined }),
}));
vi.mock("./useProfileManager", () => ({
  useProfileManager: (callbacks: LoaderCallbacks) => {
    h.callbacks = callbacks;
    return { fetchUserData: vi.fn(), invalidateUserDataRequests: vi.fn() };
  },
}));

import { AuthProvider } from "./AuthContext";
import { AuthContext } from "@/lib/auth/auth-context-object";

const SCHOOL_1 = "1a000000-0000-4000-8000-00000000001a";
const SCHOOL_2 = "1c000000-0000-4000-8000-00000000001c";
const PROFILE_SCHOOL = "1e000000-0000-4000-8000-00000000001e";
// Invited staff hold a role GRANT, not a user_roles row, so /auth/roles
// answers no role names for them (dev staging: SYNTH_STEPUP has 0 rows).
const NO_ROLE_ROWS: UserRole[] = [];

const grantOnly = { id: "u1", tenant_id: "t1", school_id: null, organization_id: null } as Profile;

function loader(): LoaderCallbacks {
  if (!h.callbacks) throw new Error("AuthProvider did not mount the profile loader");
  return h.callbacks;
}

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
          <AuthProvider>
            <Probe />
          </AuthProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    );
  });
  return seen;
}

async function load(profile: Profile | null, roles: UserRole[], grantSchools: string[]) {
  await act(async () => {
    loader().setProfile(profile);
    loader().setRoles(roles);
    loader().setGrantSchools?.(grantSchools);
  });
}

describe("BP-ACCOUNT-MULTITENANT-001 / ADR-006 current school in the mounted auth provider", () => {
  beforeEach(() => {
    h.callbacks = null;
  });

  it("BP-ACCOUNT-MULTITENANT-001 / ADR-006 a grant-only admin's single grant school is the current school", async () => {
    const auth = await mountProvider();
    await load(grantOnly, NO_ROLE_ROWS, [SCHOOL_1]);
    expect(auth.current?.getCurrentSchoolId()).toBe(SCHOOL_1);
    expect(auth.current?.getCurrentOrganizationId()).toBe(SCHOOL_1);
    expect(auth.current?.grantSchools).toEqual([SCHOOL_1]);
  });

  it("BP-ACCOUNT-MULTITENANT-001 / ADR-006 several grant schools leave no current school", async () => {
    const auth = await mountProvider();
    await load(grantOnly, NO_ROLE_ROWS, [SCHOOL_1, SCHOOL_2]);
    expect(auth.current?.getCurrentSchoolId()).toBeNull();
    expect(auth.current?.grantSchools).toEqual([SCHOOL_1, SCHOOL_2]);
  });

  it("BP-ACCOUNT-MULTITENANT-001 / ADR-006 a profile school still wins over a grant school", async () => {
    const auth = await mountProvider();
    await load({ ...grantOnly, organization_id: PROFILE_SCHOOL }, NO_ROLE_ROWS, [SCHOOL_1]);
    expect(auth.current?.getCurrentSchoolId()).toBe(PROFILE_SCHOOL);
  });

  it("BP-ACCOUNT-MULTITENANT-001 / ADR-006 clearing the identity (sign-out or principal reset) drops the grant school", async () => {
    const auth = await mountProvider();
    await load(grantOnly, NO_ROLE_ROWS, [SCHOOL_1]);
    // Precondition: the grant school was current, so the reset below has something to clear.
    expect(auth.current?.getCurrentSchoolId()).toBe(SCHOOL_1);
    expect(auth.current?.grantSchools).toEqual([SCHOOL_1]);
    await act(async () => {
      loader().setProfile(null);
      loader().setRoles([]);
    });
    expect(auth.current?.getCurrentSchoolId()).toBeNull();
    expect(auth.current?.grantSchools).toEqual([]);
  });
});
