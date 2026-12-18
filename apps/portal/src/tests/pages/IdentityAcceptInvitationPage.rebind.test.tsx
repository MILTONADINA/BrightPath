/**
 * PR #628 review: (1) a session minted before acceptance carries no tenant and
 * the BFF refuses it once the tenant is bound, so the page signs in again after
 * redeeming; (2) a required second factor is completed before the invitation
 * is redeemed (and again on the rebound session), never skipped; (3) after
 * setup the page always attempts acceptance once the factor is done and lands
 * only on success or the holder-only ALREADY_ACCEPTED outcome (INV-AUTHZ-170).
 */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const TOKEN = "e".repeat(64);
const EMAIL = "invitee@school.example";
const PASSWORD = "Correct-Horse-9x";

const ceremonies = vi.hoisted(() => ({ completeInvitationSetup: vi.fn() }));
const session = vi.hoisted(() => ({ webSessionLogin: vi.fn() }));
const identity = vi.hoisted(() => ({ acceptIdentityInvitation: vi.fn() }));
const auth = vi.hoisted(() => ({ refreshUserData: vi.fn() }));
const navigate = vi.hoisted(() => vi.fn());
const location = vi.hoisted(() => ({ hash: "" }));

vi.mock("@/lib/web-session/invitation-setup-client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/web-session/invitation-setup-client")>();
  return { ...actual, completeInvitationSetup: ceremonies.completeInvitationSetup };
});
vi.mock("@/lib/api/auth/web-session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/auth/web-session")>();
  return { ...actual, webSessionLogin: session.webSessionLogin };
});
vi.mock("@/lib/api/identity/identity-api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/identity/identity-api")>();
  return { ...actual, acceptIdentityInvitation: identity.acceptIdentityInvitation };
});
vi.mock("@/components/auth-ceremonies/mfa/SignInMfaStep", () => ({
  SignInMfaStep: ({ onElevated }: { onElevated: () => void }) => (
    <button type="button" onClick={() => onElevated()}>stub verify second factor</button>
  ),
}));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ refreshUserData: auth.refreshUserData }) }));
vi.mock("@/hooks/useOnlineStatus", () => ({ useOnlineStatus: () => true }));
vi.mock("@/lib/api/identity/identity-error-map", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/identity/identity-error-map")>();
  return { ...actual, mapIdentityError: () => ({ kind: "refused" }) };
});
vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router-dom")>();
  return {
    ...actual,
    useNavigate: () => navigate,
    useLocation: () => ({ pathname: "/identity/accept", search: "", hash: location.hash, state: null, key: "k" }),
    useSearchParams: () => [new URLSearchParams(), vi.fn()],
  };
});

import IdentityAcceptInvitationPage from "@/pages/identity/IdentityAcceptInvitationPage";
import { IDENTITY_INVITATION_REFUSAL_COPY } from "@/lib/api/identity/identity-error-map";

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });

function renderAt(hash: string) {
  location.hash = hash;
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={["/identity/accept"]}>
        <IdentityAcceptInvitationPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function fill(label: RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function submit() {
  fireEvent.click(screen.getByRole("button", { name: /set password & accept invitation/i }));
}

beforeEach(() => {
  vi.clearAllMocks();
  ceremonies.completeInvitationSetup.mockResolvedValue({ ok: true, value: null });
  // An account that existed before setup and has no tenant: setup granted nothing.
  session.webSessionLogin.mockResolvedValue({ userId: "u1", tenantId: null });
  identity.acceptIdentityInvitation.mockResolvedValue({ invitation_id: "i1", grant_id: "g1" });
  auth.refreshUserData.mockResolvedValue(undefined);
});

describe("invitation setup for an existing tenantless account: session rebind and required MFA", () => {
  function startSetup() {
    renderAt(`#t=${TOKEN}&purpose=setup`);
    fill(/your email address/i, EMAIL);
    fill(/create password/i, PASSWORD);
    fill(/confirm password/i, PASSWORD);
    submit();
  }

  it("signs in again after acceptance so the session carries the invited tenant", async () => {
    startSetup();
    await waitFor(() => expect(navigate).toHaveBeenCalledWith("/dashboard", { replace: true }));
    expect(session.webSessionLogin).toHaveBeenCalledTimes(2);
    const acceptAt = identity.acceptIdentityInvitation.mock.invocationCallOrder[0];
    const [first, second] = session.webSessionLogin.mock.invocationCallOrder;
    expect(first).toBeLessThan(acceptAt);
    expect(second).toBeGreaterThan(acceptAt);
    expect(auth.refreshUserData.mock.invocationCallOrder[0]).toBeGreaterThan(second);
  });

  it("completes a required second factor before redeeming the invitation", async () => {
    session.webSessionLogin.mockResolvedValueOnce({ userId: "u1", tenantId: null, mfaRequired: true });
    startSetup();
    const verify = await screen.findByRole("button", { name: /stub verify second factor/i });
    expect(identity.acceptIdentityInvitation).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
    fireEvent.click(verify);
    await waitFor(() => expect(navigate).toHaveBeenCalledWith("/dashboard", { replace: true }));
    expect(identity.acceptIdentityInvitation).toHaveBeenCalledTimes(1);
  });

  it("requires the second factor again on the rebound session before the dashboard", async () => {
    session.webSessionLogin
      .mockResolvedValueOnce({ userId: "u1", tenantId: null })
      .mockResolvedValueOnce({ userId: "u1", tenantId: "t1", mfaRequired: true });
    startSetup();
    const verify = await screen.findByRole("button", { name: /stub verify second factor/i });
    expect(identity.acceptIdentityInvitation).toHaveBeenCalledTimes(1);
    expect(navigate).not.toHaveBeenCalled();
    fireEvent.click(verify);
    await waitFor(() => expect(navigate).toHaveBeenCalledWith("/dashboard", { replace: true }));
  });

  it("a new subject that must complete MFA: no acceptance before the factor, one attempt after it, ALREADY_ACCEPTED lands", async () => {
    // Setup already consumed the invitation and granted: the fresh session is tenant-bound.
    session.webSessionLogin.mockResolvedValueOnce({ userId: "u1", tenantId: "t1", mfaRequired: true });
    identity.acceptIdentityInvitation.mockRejectedValueOnce({
      response: { status: 409, data: { error: { code: "IDENTITY.INVITATION.ALREADY_ACCEPTED" } } },
    });
    startSetup();
    const verify = await screen.findByRole("button", { name: /stub verify second factor/i });
    expect(identity.acceptIdentityInvitation).toHaveBeenCalledTimes(0);
    expect(navigate).not.toHaveBeenCalled();
    fireEvent.click(verify);
    await waitFor(() => expect(navigate).toHaveBeenCalledWith("/dashboard", { replace: true }));
    expect(identity.acceptIdentityInvitation).toHaveBeenCalledTimes(1);
    expect(identity.acceptIdentityInvitation.mock.invocationCallOrder[0]).toBeGreaterThan(
      session.webSessionLogin.mock.invocationCallOrder[0],
    );
    expect(session.webSessionLogin).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(IDENTITY_INVITATION_REFUSAL_COPY)).toBeNull();
  });

  it("a new subject that must complete MFA: a generic refusal after the factor does not land", async () => {
    session.webSessionLogin.mockResolvedValueOnce({ userId: "u1", tenantId: "t1", mfaRequired: true });
    identity.acceptIdentityInvitation.mockRejectedValueOnce({
      response: { status: 409, data: { error: { code: "IDENTITY.INVITATION.REFUSED" } } },
    });
    startSetup();
    const verify = await screen.findByRole("button", { name: /stub verify second factor/i });
    expect(identity.acceptIdentityInvitation).toHaveBeenCalledTimes(0);
    fireEvent.click(verify);
    expect(await screen.findByText(IDENTITY_INVITATION_REFUSAL_COPY)).toBeTruthy();
    expect(identity.acceptIdentityInvitation).toHaveBeenCalledTimes(1);
    expect(session.webSessionLogin).toHaveBeenCalledTimes(1);
    expect(auth.refreshUserData).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });
});
