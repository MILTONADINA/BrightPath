/**
 * BPA-AUTH-CEREMONIES — US-05.3 (BP-IDENTITY-RECOVERY-001), FR-003, FR-011,
 * FR-002, ADR-005: an invited holder sets the initial password through the
 * single-use setup link (POST /auth/setup/complete via completeLink), the BFF
 * opens the session (webSessionLogin) and the backend redeems the invitation.
 * The browser makes no provider Auth call, and used, expired or swapped links
 * get one identity-opaque refusal.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const SETUP_TOKEN = "A".repeat(43);
const INVITATION_TOKEN = "invitation-capability-token";
const PASSWORD = "  Canary-Pa55word-é中  ";

const webSession = vi.hoisted(() => ({
  completeLink: vi.fn(),
  webSessionLogin: vi.fn(),
}));
const setup = vi.hoisted(() => ({
  useInvitation: vi.fn(),
  acceptInvitation: vi.fn(),
}));
const navigate = vi.hoisted(() => vi.fn());
const providerAuth = vi.hoisted(() => ({
  getSession: vi.fn(),
  signUp: vi.fn(),
  signInWithPassword: vi.fn(),
  updateUser: vi.fn(),
}));

vi.mock("@/lib/api/auth/web-session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/auth/web-session")>();
  return { ...actual, ...webSession, newIntentId: () => "intent-0000-0001" };
});
vi.mock("@/hooks/useSetup", () => ({
  useInvitation: setup.useInvitation,
  useAcceptInvitation: () => ({ mutateAsync: setup.acceptInvitation }),
}));
vi.mock("@/lib/auth/supabase-client", () => ({ supabase: { auth: providerAuth } }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router-dom")>();
  return { ...actual, useNavigate: () => navigate };
});

import AcceptInvitation from "./AcceptInvitation";
import { WebSessionError } from "@/lib/api/auth/web-session";
import {
  INVITATION_ACCEPT_REFUSAL,
  INVITATION_LINK_REFUSAL,
  readSetupLinkFragment,
} from "./acceptInvitationHelpers";

const preview = {
  username: "principal.one",
  display_name: "Principal One",
  email: "principal@school.example",
  role: "principal",
  status: "pending",
  expires_at: new Date(Date.now() + 3_600_000).toISOString(),
};

function renderAt(hash = "") {
  window.history.replaceState({}, "", `/accept-invitation?token=${INVITATION_TOKEN}${hash}`);
  return render(
    <MemoryRouter initialEntries={[`/accept-invitation?token=${INVITATION_TOKEN}`]}>
      <AcceptInvitation />
    </MemoryRouter>,
  );
}

function fill(label: RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

beforeEach(() => {
  vi.clearAllMocks();
  setup.useInvitation.mockReturnValue({ data: preview, isLoading: false, error: null });
  setup.acceptInvitation.mockResolvedValue(undefined);
  webSession.completeLink.mockResolvedValue({ reauthenticationRequired: true });
  webSession.webSessionLogin.mockResolvedValue({ userId: "u1" });
});

describe("US-05.3 invitation acceptance through the BFF", () => {
  it("setup link: completeLink, then webSessionLogin, then backend acceptance, in order", async () => {
    renderAt(`#purpose=setup&token=${SETUP_TOKEN}`);
    fill(/create password/i, PASSWORD);
    fill(/confirm password/i, PASSWORD);
    fireEvent.click(screen.getByRole("button", { name: /set password & accept invitation/i }));

    await waitFor(() => expect(setup.acceptInvitation).toHaveBeenCalledWith(INVITATION_TOKEN));
    expect(webSession.completeLink).toHaveBeenCalledWith("setup", SETUP_TOKEN, PASSWORD, "intent-0000-0001");
    expect(webSession.webSessionLogin).toHaveBeenCalledWith(preview.email, PASSWORD);
    const order = [
      webSession.completeLink.mock.invocationCallOrder[0],
      webSession.webSessionLogin.mock.invocationCallOrder[0],
      setup.acceptInvitation.mock.invocationCallOrder[0],
    ];
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(navigate).toHaveBeenCalledWith("/dashboard");
    // The setup artifact is stripped from the address bar.
    expect(window.location.hash).toBe("");
  });

  it("without a setup link the holder signs in through the BFF only (no completeLink)", async () => {
    renderAt();
    fill(/^password/i, PASSWORD);
    fireEvent.click(screen.getByRole("button", { name: /sign in & accept invitation/i }));
    await waitFor(() => expect(setup.acceptInvitation).toHaveBeenCalledWith(INVITATION_TOKEN));
    expect(webSession.completeLink).not.toHaveBeenCalled();
    expect(webSession.webSessionLogin).toHaveBeenCalledWith(preview.email, PASSWORD);
  });

  it("makes no provider Auth call on any path", async () => {
    renderAt(`#purpose=setup&token=${SETUP_TOKEN}`);
    fill(/create password/i, PASSWORD);
    fill(/confirm password/i, PASSWORD);
    fireEvent.click(screen.getByRole("button", { name: /set password & accept invitation/i }));
    await waitFor(() => expect(setup.acceptInvitation).toHaveBeenCalled());
    for (const fn of Object.values(providerAuth)) expect(fn).not.toHaveBeenCalled();

    const url = new URL(import.meta.url);
    const dir = dirname(url.protocol === "file:"
      ? fileURLToPath(url)
      : decodeURIComponent(url.pathname).replace(/^\/@fs/, ""));
    for (const file of ["AcceptInvitation.tsx", "acceptInvitationHelpers.ts", "acceptInvitationViews.tsx", "NewSignupFlow.tsx"]) {
      const source = readFileSync(join(dir, file), "utf8");
      expect(source).not.toMatch(/supabase\.auth\./);
      expect(source).not.toMatch(/supabase-client/);
    }
  });

  it.each([
    ["used", "denied"],
    ["expired", "denied"],
    ["swapped", "denied"],
  ] as const)("a %s setup link gets the one generic refusal and no session or acceptance", async (_case, failure) => {
    webSession.completeLink.mockRejectedValueOnce(new WebSessionError(failure, 400));
    renderAt(`#purpose=setup&token=${SETUP_TOKEN}`);
    fill(/create password/i, PASSWORD);
    fill(/confirm password/i, PASSWORD);
    fireEvent.click(screen.getByRole("button", { name: /set password & accept invitation/i }));
    expect(await screen.findByText(INVITATION_LINK_REFUSAL)).toBeTruthy();
    expect(webSession.webSessionLogin).not.toHaveBeenCalled();
    expect(setup.acceptInvitation).not.toHaveBeenCalled();
  });

  it("a backend acceptance refusal (e.g. different mailbox) is shown generically", async () => {
    setup.acceptInvitation.mockRejectedValueOnce(new Error("This invitation was sent to a different email address"));
    renderAt();
    fill(/^password/i, PASSWORD);
    fireEvent.click(screen.getByRole("button", { name: /sign in & accept invitation/i }));
    expect(await screen.findByText(INVITATION_ACCEPT_REFUSAL)).toBeTruthy();
    expect(screen.queryByText(/different email/i)).toBeNull();
    expect(navigate).not.toHaveBeenCalled();
  });

  it.each([
    ["unknown or used invitation", { data: undefined, isLoading: false, error: new Error("Invitation not found or expired") }],
    ["expired invitation", { data: { ...preview, expires_at: new Date(Date.now() - 1000).toISOString() }, isLoading: false, error: null }],
  ])("an %s shows the same identity-opaque refusal", (_case, state) => {
    setup.useInvitation.mockReturnValue(state);
    renderAt();
    expect(screen.getByText(INVITATION_LINK_REFUSAL)).toBeTruthy();
    expect(screen.queryByLabelText(/password/i)).toBeNull();
  });

  it("honours only a well-formed setup artifact from the fragment", () => {
    expect(readSetupLinkFragment(`#purpose=setup&token=${SETUP_TOKEN}`)).toBe(SETUP_TOKEN);
    expect(readSetupLinkFragment(`#purpose=recovery&token=${SETUP_TOKEN}`)).toBeNull();
    expect(readSetupLinkFragment("#purpose=setup&token=short")).toBeNull();
    expect(readSetupLinkFragment("")).toBeNull();
  });
});
