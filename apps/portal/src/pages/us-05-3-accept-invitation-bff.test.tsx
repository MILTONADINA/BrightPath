// INV-VERIFY-024-TOPOLOGY: Verifies the invitation pages, helpers and setup client keep no import wiring to provider Auth or supabase-js.
/**
 * US-05.3 (BP-IDENTITY-RECOVERY-001), FR-003, FR-011, FR-002, ADR-005 /
 * OWNER-INVITE-001 Option A: the email an invitation sends carries the
 * ACCOUNT_SETUP ceremony link `/accept#t=<invitation token>&purpose=setup`.
 *
 * These tests mount the real public landing and the real identity accept page,
 * so the assertion is on the whole link path and not on one rewritten screen:
 * the landing forwards the token in the fragment (never a query), the accept
 * page runs the BFF setup ceremony with the invitation token and the typed
 * contact address, opens the BFF session, redeems the invitation through
 * POST /identity/invitations/accept, refreshes the session's roles and lands on
 * /dashboard.
 *
 * The superseded two-token design is replaced, not dropped: a 43-character
 * `completeLink("setup", …)` artifact plus a preview-supplied address maps to
 * `completeInvitationSetup(invitationToken, typed contact_email)`; the
 * preview-driven `webSessionLogin(preview.email, …)` maps to the BFF sign-in
 * with the typed address; the `useAcceptInvitation` hook maps to
 * POST /identity/invitations/accept.
 */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const TOKEN = "a".repeat(64);
const EMAIL = "invitee@school.example";
const PASSWORD = "Correct-Horse-9x";

const ceremonies = vi.hoisted(() => ({ completeInvitationSetup: vi.fn() }));
const session = vi.hoisted(() => ({ webSessionLogin: vi.fn() }));
const identity = vi.hoisted(() => ({ acceptIdentityInvitation: vi.fn() }));
const auth = vi.hoisted(() => ({ refreshUserData: vi.fn() }));
const providerAuth = vi.hoisted(() => ({
  getSession: vi.fn(),
  signUp: vi.fn(),
  signInWithPassword: vi.fn(),
  updateUser: vi.fn(),
}));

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
vi.mock("@/lib/auth/supabase-client", () => ({ supabase: { auth: providerAuth } }));

import AcceptInvitation from "./AcceptInvitation";
import IdentityAcceptInvitationPage from "./identity/IdentityAcceptInvitationPage";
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

function submitSetup() {
  fireEvent.click(screen.getByRole("button", { name: /set password & accept invitation/i }));
}

/** Every key and value this tab persisted, so a leaked secret is visible. */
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
  // A subject setup created: setup granted, so the fresh session is tenant-bound.
  session.webSessionLogin.mockResolvedValue({ userId: "u1", tenantId: "t1" });
  identity.acceptIdentityInvitation.mockResolvedValue({ invitation_id: "i1", grant_id: "g1" });
  auth.refreshUserData.mockResolvedValue(undefined);
});

describe("US-05.3 invitation acceptance through the BFF", () => {
  it("setup link: ceremony, sign-in, already-accepted check, role refresh, dashboard in order", async () => {
    identity.acceptIdentityInvitation.mockRejectedValueOnce({
      response: { status: 409, data: { error: { code: "IDENTITY.INVITATION.ALREADY_ACCEPTED" } } },
    });
    renderAt(`/accept#t=${TOKEN}&purpose=setup`);
    expect(
      await screen.findByRole("heading", { name: /set your password and join/i }),
    ).toBeInTheDocument();

    // The landing forwarded the link in the fragment, never in a query string.
    const landed = screen.getByTestId("location").textContent ?? "";
    expect(landed.startsWith("/identity/accept#")).toBe(true);
    expect(landed).not.toContain("?");
    expect(landed).toContain(`t=${TOKEN}`);
    expect(landed).toContain("purpose=setup");

    fill(/your email address/i, EMAIL);
    fill(/create password/i, PASSWORD);
    fill(/confirm password/i, PASSWORD);
    submitSetup();

    expect(await screen.findByTestId("dashboard")).toBeInTheDocument();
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
    expect(auth.refreshUserData).toHaveBeenCalledTimes(1);
    const order = [
      ceremonies.completeInvitationSetup.mock.invocationCallOrder[0],
      session.webSessionLogin.mock.invocationCallOrder[0],
      identity.acceptIdentityInvitation.mock.invocationCallOrder[0],
      auth.refreshUserData.mock.invocationCallOrder[0],
    ];
    expect(order).toEqual([...order].sort((left, right) => left - right));
    expect(window.location.search).toBe("");
    expect(storedText()).not.toContain(TOKEN);
    expect(storedText()).not.toContain(EMAIL);
  });

  it("no setup link: accepts under the existing session without a ceremony, password or sign-in", async () => {
    renderAt(`/accept#t=${TOKEN}`);
    fireEvent.click(await screen.findByRole("button", { name: /accept invitation/i }));

    await waitFor(() =>
      expect(identity.acceptIdentityInvitation).toHaveBeenCalledWith({
        intent_id: expect.any(String),
        token: TOKEN,
      }),
    );
    expect(ceremonies.completeInvitationSetup).not.toHaveBeenCalled();
    expect(session.webSessionLogin).not.toHaveBeenCalled();
    expect(screen.queryByLabelText(/password/i)).toBeNull();

    fireEvent.click(await screen.findByRole("button", { name: /continue/i }));
    expect(await screen.findByTestId("dashboard")).toBeInTheDocument();
  });

  it("no setup link: a reauth answer asks for sign-in instead of refusing the link", async () => {
    identity.acceptIdentityInvitation.mockRejectedValueOnce({
      response: { status: 401, data: { error: { code: "UNAUTHORIZED" } } },
    });
    renderAt(`/accept#t=${TOKEN}`);
    fireEvent.click(await screen.findByRole("button", { name: /accept invitation/i }));

    expect(await screen.findByText(IDENTITY_COPY.reauth)).toBeInTheDocument();
    expect(screen.queryByText(IDENTITY_INVITATION_REFUSAL_COPY)).toBeNull();
    expect(screen.getByRole("button", { name: /try again/i })).toBeInTheDocument();
    expect(auth.refreshUserData).not.toHaveBeenCalled();
    expect(screen.queryByTestId("dashboard")).toBeNull();
  });

  it.each(["link_invalid", "rejected"] as const)(
    "a setup ceremony that answers %s is refused generically and never signs in or accepts",
    async (failure) => {
      ceremonies.completeInvitationSetup.mockResolvedValueOnce({ ok: false, failure });
      renderAt(`/accept#t=${TOKEN}&purpose=setup`);
      await screen.findByRole("heading", { name: /set your password and join/i });
      fill(/your email address/i, "someone.else@other.example");
      fill(/create password/i, PASSWORD);
      fill(/confirm password/i, PASSWORD);
      submitSetup();

      expect(await screen.findByText(IDENTITY_INVITATION_REFUSAL_COPY)).toBeInTheDocument();
      expect(screen.queryByText(/expired|already used|revoked/i)).toBeNull();
      expect(session.webSessionLogin).not.toHaveBeenCalled();
      expect(identity.acceptIdentityInvitation).not.toHaveBeenCalled();
      expect(auth.refreshUserData).not.toHaveBeenCalled();
      expect(screen.queryByTestId("dashboard")).toBeNull();
      expect(storedText()).not.toContain(TOKEN);
    },
  );

  it("a malformed link is refused without any request", async () => {
    renderAt("/accept#t=short&purpose=setup");
    expect(await screen.findByText(IDENTITY_INVITATION_REFUSAL_COPY)).toBeInTheDocument();
    expect(ceremonies.completeInvitationSetup).not.toHaveBeenCalled();
    expect(session.webSessionLogin).not.toHaveBeenCalled();
    expect(identity.acceptIdentityInvitation).not.toHaveBeenCalled();
  });

  it("makes no provider Auth call and references no provider client", async () => {
    renderAt(`/accept#t=${TOKEN}&purpose=setup`);
    await screen.findByRole("heading", { name: /set your password and join/i });
    fill(/your email address/i, EMAIL);
    fill(/create password/i, PASSWORD);
    fill(/confirm password/i, PASSWORD);
    submitSetup();
    await screen.findByTestId("dashboard");
    for (const call of Object.values(providerAuth)) expect(call).not.toHaveBeenCalled();

    const dir = path.resolve(process.cwd(), "src");
    for (const file of [
      "pages/AcceptInvitation.tsx",
      "pages/acceptInvitationHelpers.ts",
      "pages/identity/IdentityAcceptInvitationPage.tsx",
      "lib/web-session/invitation-setup-client.ts",
    ]) {
      const source = readFileSync(path.join(dir, file), "utf8");
      expect(source).not.toMatch(/supabase\.auth\./);
      expect(source).not.toMatch(/supabase-client/);
      // A direct supabase-js import would bypass the supabase-client alias above.
      expect(source).not.toMatch(/import[^;]*['"]@supabase\/supabase-js['"]/);
    }
  });
});
