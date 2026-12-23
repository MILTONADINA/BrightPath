/**
 * Feature 96 US-96.3 / FR-009 / O-96-3 — accept screen behaviour.
 *
 * The landing no longer renders a form of its own: `/accept`, and the legacy
 * `/accept-invitation?token=` and `/accept-invitation/<token>` forms, forward
 * the link to /identity/accept. These tests therefore mount the real landing
 * and the real identity accept page together, and assert US-96.3 on the screen
 * that now exists:
 *
 * - replayed, expired, revoked, malformed, unknown and swapped-subject links
 *   all produce the one generic refusal and create nothing;
 * - the token travels in the fragment and in request bodies only — never a
 *   path, a query string or storage;
 * - no identity data the server holds about the invitation (school, role,
 *   address) reaches the screen; only what the invitee types is used;
 * - a transport failure is not presented as an invalid link.
 *
 * The preview-driven masked-address summary is superseded by design (O-21-2:
 * the plaintext-token preview endpoint is server-denied), so its assertion
 * becomes "nothing about the invitation is rendered" rather than being dropped.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const TOKEN = "a".repeat(64);
const STRONG_PASSWORD = "Sufficiently#Strong9Pass";

const ceremonies = vi.hoisted(() => ({ completeInvitationSetup: vi.fn() }));
const session = vi.hoisted(() => ({ webSessionLogin: vi.fn() }));
const identity = vi.hoisted(() => ({ acceptIdentityInvitation: vi.fn() }));
const auth = vi.hoisted(() => ({ refreshUserData: vi.fn() }));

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

import AcceptInvitation from "@/pages/AcceptInvitation";
import { readInvitationLinkToken } from "@/pages/AcceptInvitation.helpers";
import IdentityAcceptInvitationPage from "@/pages/identity/IdentityAcceptInvitationPage";
import { IDENTITY_COPY } from "@/components/identity/identity-copy";
import { IDENTITY_INVITATION_REFUSAL_COPY } from "@/lib/api/identity/identity-error-map";

function LocationProbe() {
  const { pathname, search, hash } = useLocation();
  return <output data-testid="location">{`${pathname}${search}${hash}`}</output>;
}

function renderAt(entry: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route path="/accept" element={<><AcceptInvitation /><LocationProbe /></>} />
          <Route path="/accept-invitation" element={<><AcceptInvitation /><LocationProbe /></>} />
          <Route
            path="/accept-invitation/:token"
            element={<><AcceptInvitation /><LocationProbe /></>}
          />
          <Route
            path="/identity/accept"
            element={<><IdentityAcceptInvitationPage /><LocationProbe /></>}
          />
          <Route path="/dashboard" element={<div data-testid="dashboard" />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function fill(label: RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function storedText(): string {
  const dump = (store: Storage) =>
    Array.from({ length: store.length }, (_, index) => {
      const key = store.key(index) ?? "";
      return `${key}=${store.getItem(key) ?? ""}`;
    }).join("\n");
  return [dump(window.localStorage), dump(window.sessionStorage)].join("\n");
}

beforeEach(() => {
  vi.clearAllMocks();
  ceremonies.completeInvitationSetup.mockResolvedValue({ ok: true, value: null });
  session.webSessionLogin.mockResolvedValue({ userId: "u1" });
  identity.acceptIdentityInvitation.mockResolvedValue({ invitation_id: "i1", grant_id: "g1" });
  auth.refreshUserData.mockResolvedValue(undefined);
});

describe("AcceptInvitation US-96.3 (BP-INVITATION-REVOKE-001)", () => {
  it.each([
    ["replayed", 409],
    ["expired", 410],
    ["revoked", 404],
    ["swapped-subject", 403],
  ] as const)(
    "a %s link shows the one generic refusal, creates nothing and never redirects",
    async (_case, status) => {
      identity.acceptIdentityInvitation.mockRejectedValueOnce({
        response: { status, data: { error: { code: "IDENTITY.INVITATION.REFUSED" } } },
      });
      renderAt(`/accept#t=${TOKEN}`);
      fireEvent.click(await screen.findByRole("button", { name: /accept invitation/i }));

      expect(await screen.findByText(IDENTITY_INVITATION_REFUSAL_COPY)).toBeInTheDocument();
      expect(document.body.textContent).not.toMatch(/expired|revoked|already used|different email/i);
      expect(ceremonies.completeInvitationSetup).not.toHaveBeenCalled();
      expect(session.webSessionLogin).not.toHaveBeenCalled();
      expect(auth.refreshUserData).not.toHaveBeenCalled();
      expect(screen.queryByTestId("dashboard")).toBeNull();
      expect(screen.queryByLabelText(/create password/i)).toBeNull();
    },
  );

  it("a malformed token is refused without any request", () => {
    renderAt("/accept#t=short");
    expect(screen.getByText(IDENTITY_INVITATION_REFUSAL_COPY)).toBeInTheDocument();
    expect(identity.acceptIdentityInvitation).not.toHaveBeenCalled();
    expect(ceremonies.completeInvitationSetup).not.toHaveBeenCalled();
  });

  it("a link without a token is refused without any request", async () => {
    renderAt("/accept");
    expect(await screen.findByText(IDENTITY_INVITATION_REFUSAL_COPY)).toBeInTheDocument();
    expect(identity.acceptIdentityInvitation).not.toHaveBeenCalled();
    expect(screen.queryByLabelText(/create password/i)).toBeNull();
  });

  it("refuses a typed address that cannot be the invitation's before any sign-in or acceptance", async () => {
    ceremonies.completeInvitationSetup.mockResolvedValueOnce({ ok: false, failure: "rejected" });
    renderAt(`/accept#t=${TOKEN}&purpose=setup`);
    await screen.findByRole("heading", { name: /set your password and join/i });
    fill(/your email address/i, "mallory@evil.test");
    fill(/create password/i, STRONG_PASSWORD);
    fill(/confirm password/i, STRONG_PASSWORD);
    fireEvent.click(screen.getByRole("button", { name: /set password & accept invitation/i }));

    expect(await screen.findByText(IDENTITY_INVITATION_REFUSAL_COPY)).toBeInTheDocument();
    expect(session.webSessionLogin).not.toHaveBeenCalled();
    expect(identity.acceptIdentityInvitation).not.toHaveBeenCalled();
    expect(document.body.textContent).not.toContain("mallory@evil.test");
  });

  it("sends the fragment token only in request bodies, never in a path, query or storage", async () => {
    renderAt(`/accept-invitation?token=${TOKEN}&utm=mail`);
    await waitFor(() =>
      expect(screen.getByTestId("location")).toHaveTextContent(`/identity/accept#t=${TOKEN}`),
    );

    fireEvent.click(await screen.findByRole("button", { name: /accept invitation/i }));
    await waitFor(() =>
      expect(identity.acceptIdentityInvitation).toHaveBeenCalledWith({
        intent_id: expect.any(String),
        token: TOKEN,
      }),
    );
    const location = screen.getByTestId("location").textContent ?? "";
    expect(location.split("#")[0]).toBe("/identity/accept");
    expect(location).not.toContain("token=");
    expect(location).toContain(`t=${TOKEN}`);
    expect(screen.getByRole("main").textContent).not.toContain(TOKEN);
    expect(storedText()).not.toContain(TOKEN);
  });

  it("moves a legacy path-token link into the fragment", async () => {
    renderAt(`/accept-invitation/${TOKEN}`);
    await waitFor(() =>
      expect(screen.getByTestId("location")).toHaveTextContent(`/identity/accept#t=${TOKEN}`),
    );
  });

  it("renders nothing the server knows about the invitation — no school, role or address", async () => {
    identity.acceptIdentityInvitation.mockResolvedValueOnce({
      invitation_id: "i1",
      grant_id: "g1",
      school_name: "Hill School",
      role: "principal",
      masked_email: "j***@example.org",
      email: "jane.doe@example.org",
      username: "jdoe",
      display_name: "Jane Doe",
    });
    renderAt(`/accept#t=${TOKEN}`);
    fireEvent.click(await screen.findByRole("button", { name: /accept invitation/i }));

    expect(await screen.findByText(IDENTITY_COPY.accept.accepted)).toBeInTheDocument();
    for (const secret of ["Hill School", "principal", "j***", "jane.doe", "jdoe", "Jane Doe"]) {
      expect(document.body.textContent).not.toContain(secret);
    }
  });

  it("a network failure is not presented as an invalid link", async () => {
    identity.acceptIdentityInvitation.mockRejectedValueOnce({ response: { status: 503 } });
    renderAt(`/accept#t=${TOKEN}`);
    fireEvent.click(await screen.findByRole("button", { name: /accept invitation/i }));

    // The pending copy also shows while the request is in flight; only the
    // retry action marks that the request has failed, so wait for that first.
    const retry = await screen.findByRole("button", { name: /try again/i });
    expect(screen.getByText(IDENTITY_COPY.accept.pending)).toBeInTheDocument();
    expect(screen.queryByText(IDENTITY_INVITATION_REFUSAL_COPY)).toBeNull();
    expect(retry).toBeInTheDocument();
  });

  it("reads the token from the fragment first, then the legacy query, then the path", () => {
    expect(readInvitationLinkToken(`#t=${TOKEN}`, "?token=other", undefined)).toBe(TOKEN);
    expect(readInvitationLinkToken("", "?token=query-token", undefined)).toBe("query-token");
    expect(readInvitationLinkToken("", "", "path-token")).toBe("path-token");
    expect(readInvitationLinkToken("", "", undefined)).toBeNull();
  });
});
