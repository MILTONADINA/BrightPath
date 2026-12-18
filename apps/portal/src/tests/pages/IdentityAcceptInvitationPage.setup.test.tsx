/**
 * OWNER-INVITE-001 / US-05.3 / FR-011 / INV-AUTHZ-170: the accept page runs
 * the BFF setup ceremony for an invitation link (for a new subject the backend
 * creates it, consumes the invitation and writes the grant), signs in fresh
 * through the BFF, refreshes the session's roles and lands on the invited
 * role's dashboard after acceptance or its own already-accepted outcome. Every
 * failure stays identity-opaque; no provider Auth call is made.
 */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const TOKEN = "e".repeat(64);
const EMAIL = "invitee@school.example";
const PASSWORD = "test-password-1";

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
  // A subject setup created: its fresh session is bound to the invitation tenant.
  session.webSessionLogin.mockResolvedValue({ userId: "u1", tenantId: "t1" });
  identity.acceptIdentityInvitation.mockResolvedValue({ invitation_id: "i1", grant_id: "g1" });
  auth.refreshUserData.mockResolvedValue(undefined);
});

describe("invitation setup through the BFF", () => {
  it("new subject: accept once returns ALREADY_ACCEPTED, one sign-in and dashboard without refusal", async () => {
    identity.acceptIdentityInvitation.mockRejectedValueOnce({
      response: { status: 409, data: { error: { code: "IDENTITY.INVITATION.ALREADY_ACCEPTED" } } },
    });
    renderAt(`#t=${TOKEN}&purpose=setup`);
    fill(/your email address/i, EMAIL);
    fill(/create password/i, PASSWORD);
    fill(/confirm password/i, PASSWORD);
    submit();

    await waitFor(() => expect(navigate).toHaveBeenCalledWith("/dashboard", { replace: true }));
    expect(ceremonies.completeInvitationSetup).toHaveBeenCalledWith(
      TOKEN,
      EMAIL,
      PASSWORD,
      undefined,
      expect.any(String),
    );
    expect(session.webSessionLogin).toHaveBeenCalledTimes(1);
    expect(session.webSessionLogin).toHaveBeenCalledWith(EMAIL, PASSWORD);
    expect(identity.acceptIdentityInvitation).toHaveBeenCalledTimes(1);
    expect(identity.acceptIdentityInvitation).toHaveBeenCalledWith({ intent_id: expect.any(String), token: TOKEN });
    expect(auth.refreshUserData).toHaveBeenCalled();
    const order = [
      ceremonies.completeInvitationSetup.mock.invocationCallOrder[0],
      session.webSessionLogin.mock.invocationCallOrder[0],
      identity.acceptIdentityInvitation.mock.invocationCallOrder[0],
      auth.refreshUserData.mock.invocationCallOrder[0],
      navigate.mock.invocationCallOrder[0],
    ];
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(screen.queryByText(IDENTITY_INVITATION_REFUSAL_COPY)).toBeNull();
  });

  it("existing tenantless account: setup grants nothing, so it signs in, accepts, signs in again and lands", async () => {
    session.webSessionLogin
      .mockResolvedValueOnce({ userId: "u1", tenantId: null })
      .mockResolvedValueOnce({ userId: "u1", tenantId: "t1" });
    renderAt(`#t=${TOKEN}&purpose=setup`);
    fill(/your email address/i, EMAIL);
    fill(/create password/i, PASSWORD);
    fill(/confirm password/i, PASSWORD);
    submit();

    await waitFor(() => expect(navigate).toHaveBeenCalledWith("/dashboard", { replace: true }));
    expect(identity.acceptIdentityInvitation).toHaveBeenCalledTimes(1);
    expect(identity.acceptIdentityInvitation).toHaveBeenCalledWith({
      intent_id: expect.any(String),
      token: TOKEN,
    });
    expect(session.webSessionLogin).toHaveBeenCalledTimes(2);
    expect(session.webSessionLogin).toHaveBeenNthCalledWith(2, EMAIL, PASSWORD);
    expect(screen.queryByText(IDENTITY_INVITATION_REFUSAL_COPY)).toBeNull();
  });

  it("existing same-tenant account: accept grants once, no second sign-in, dashboard", async () => {
    renderAt(`#t=${TOKEN}&purpose=setup`);
    fill(/your email address/i, EMAIL);
    fill(/create password/i, PASSWORD);
    fill(/confirm password/i, PASSWORD);
    submit();
    await waitFor(() => expect(navigate).toHaveBeenCalledWith("/dashboard", { replace: true }));
    expect(identity.acceptIdentityInvitation).toHaveBeenCalledTimes(1);
    expect(identity.acceptIdentityInvitation).toHaveBeenCalledWith({ intent_id: expect.any(String), token: TOKEN });
    expect(session.webSessionLogin).toHaveBeenCalledTimes(1);
    expect(auth.refreshUserData).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(IDENTITY_INVITATION_REFUSAL_COPY)).toBeNull();
  });

  it("existing different-tenant account: REFUSED never proceeds or rebinds", async () => {
    session.webSessionLogin.mockResolvedValueOnce({ userId: "u1", tenantId: "t2" });
    identity.acceptIdentityInvitation.mockRejectedValueOnce({
      response: { status: 409, data: { error: { code: "IDENTITY.INVITATION.REFUSED" } } },
    });
    renderAt(`#t=${TOKEN}&purpose=setup`);
    fill(/your email address/i, EMAIL);
    fill(/create password/i, PASSWORD);
    fill(/confirm password/i, PASSWORD);
    submit();
    expect(await screen.findByText(IDENTITY_INVITATION_REFUSAL_COPY)).toBeTruthy();
    expect(identity.acceptIdentityInvitation).toHaveBeenCalledTimes(1);
    expect(identity.acceptIdentityInvitation).toHaveBeenCalledWith({ intent_id: expect.any(String), token: TOKEN });
    expect(session.webSessionLogin).toHaveBeenCalledTimes(1);
    expect(auth.refreshUserData).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });

  it("an invalid or expired link is refused generically and never signs in", async () => {
    ceremonies.completeInvitationSetup.mockResolvedValueOnce({ ok: false, failure: "link_invalid" });
    renderAt(`#t=${TOKEN}&purpose=setup`);
    fill(/your email address/i, EMAIL);
    fill(/create password/i, PASSWORD);
    fill(/confirm password/i, PASSWORD);
    submit();

    expect(await screen.findByText(IDENTITY_INVITATION_REFUSAL_COPY)).toBeTruthy();
    expect(session.webSessionLogin).not.toHaveBeenCalled();
    expect(identity.acceptIdentityInvitation).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });

  it("a password the policy refuses is reported on the field before any request", async () => {
    ceremonies.completeInvitationSetup.mockResolvedValueOnce({ ok: false, failure: "password_policy" });
    renderAt(`#t=${TOKEN}&purpose=setup`);
    fill(/your email address/i, EMAIL);
    fill(/create password/i, "short");
    fill(/confirm password/i, "short");
    submit();

    expect(await screen.findByText(/at least 12 characters/i)).toBeTruthy();
    expect(session.webSessionLogin).not.toHaveBeenCalled();
    expect(identity.acceptIdentityInvitation).not.toHaveBeenCalled();
  });

  it("existing tenantless account: a refused acceptance shows the generic refusal and does not leave the page", async () => {
    session.webSessionLogin.mockResolvedValueOnce({ userId: "u1", tenantId: null });
    identity.acceptIdentityInvitation.mockRejectedValueOnce(new Error("refused"));
    renderAt(`#t=${TOKEN}&purpose=setup`);
    fill(/your email address/i, EMAIL);
    fill(/create password/i, PASSWORD);
    fill(/confirm password/i, PASSWORD);
    submit();

    expect(await screen.findByText(IDENTITY_INVITATION_REFUSAL_COPY)).toBeTruthy();
    expect(identity.acceptIdentityInvitation).toHaveBeenCalledTimes(1);
    expect(auth.refreshUserData).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });

  it("keeps the accept-only path for a link without the setup purpose", async () => {
    renderAt(`#t=${TOKEN}`);
    expect(screen.queryByLabelText(/your email address/i)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /accept/i }));
    await waitFor(() => expect(identity.acceptIdentityInvitation).toHaveBeenCalledWith({
      intent_id: expect.any(String),
      token: TOKEN,
    }));
    expect(ceremonies.completeInvitationSetup).not.toHaveBeenCalled();
    expect(session.webSessionLogin).not.toHaveBeenCalled();
  });

  it("a malformed link is refused without any request", () => {
    renderAt("#t=short&purpose=setup");
    expect(screen.getByText(IDENTITY_INVITATION_REFUSAL_COPY)).toBeTruthy();
    expect(ceremonies.completeInvitationSetup).not.toHaveBeenCalled();
  });
});
