import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import AcceptInvitation from "@/pages/AcceptInvitation";
import { GENERIC_INVALID_INVITATION_MESSAGE } from "@/pages/acceptInvitationViews.helpers";
import {
  readFragmentToken,
  stripLegacyTokenPath,
  stripLegacyTokenQuery,
} from "./invitationToken";

/**
 * Feature 96 US-96.3 / FR-009 / O-96-3 — accept screen behaviour.
 * Written for the integration batch; not run by the coder (owner order
 * 2026-11-10).
 */

const api = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn() }));
const auth = vi.hoisted(() => ({ signUpInvitedUser: vi.fn(), signInInvitedUser: vi.fn() }));

vi.mock("@/lib/api/backendApi", () => ({ backendApi: { post: api.post, get: api.get } }));

vi.mock("@/pages/acceptInvitationHelpers", async () => {
  const actual = await vi.importActual<typeof import("@/pages/acceptInvitationHelpers")>(
    "@/pages/acceptInvitationHelpers",
  );
  return {
    ...actual,
    signUpInvitedUser: auth.signUpInvitedUser,
    signInInvitedUser: auth.signInInvitedUser,
  };
});

vi.mock("@/lib/production-logger", () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const TOKEN = "a".repeat(64);
const STRONG_PASSWORD = "Sufficiently#Strong9Pass";

function LocationProbe() {
  const location = useLocation();
  return (
    <output data-testid="location">{`${location.pathname}${location.search}${location.hash}`}</output>
  );
}

function renderAt(entry: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route path="/accept" element={<><AcceptInvitation /><LocationProbe /></>} />
          <Route path="/accept-invitation" element={<><AcceptInvitation /><LocationProbe /></>} />
          <Route path="/accept-invitation/:token" element={<><AcceptInvitation /><LocationProbe /></>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function previewAnswers(body: unknown) {
  api.post.mockImplementation((url: string) => {
    if (url === "/onboarding/invitation/preview") return Promise.resolve({ data: body });
    return Promise.resolve({ data: { success: false, error: GENERIC_INVALID_INVITATION_MESSAGE } });
  });
}

const PENDING = {
  valid: true,
  role: "principal",
  school_name: "Hill School",
  masked_email: "j***@example.org",
};

function expectGenericFailureOnly() {
  expect(screen.getByText(GENERIC_INVALID_INVITATION_MESSAGE)).toBeInTheDocument();
  expect(screen.queryByText(/expired/i)).not.toBeInTheDocument();
  expect(screen.queryByText(/revoked/i)).not.toBeInTheDocument();
  expect(screen.queryByLabelText(/Create password/i)).not.toBeInTheDocument();
}

describe("AcceptInvitation US-96.3 (BP-INVITATION-REVOKE-001)", () => {
  beforeEach(() => {
    api.post.mockReset();
    api.get.mockReset();
    auth.signUpInvitedUser.mockReset().mockResolvedValue({ userId: "subject-b", error: null });
    auth.signInInvitedUser.mockReset().mockResolvedValue(undefined);
  });

  it("BP-BLUEPRINT-0469-R03-AC-001 replayed, expired, revoked or swapped-subject links all show one generic failure and create nothing", async () => {
    // Expired, revoked, used and unknown tokens all answer the same generic body.
    for (const body of [
      { valid: false, code: "INVITATION.INVALID" },
      { valid: false, code: "INVITATION.INVALID", status: "expired", expires_at: "2020-01-01T00:00:00Z" },
    ]) {
      previewAnswers(body);
      const view = renderAt(`/accept#t=${TOKEN}`);
      await waitFor(() => expectGenericFailureOnly());
      view.unmount();
    }

    // A malformed token rejected by the DTO (400) is just another invalid link.
    api.post.mockRejectedValue({ response: { status: 400 } });
    const malformed = renderAt(`/accept#t=${TOKEN}`);
    await waitFor(() => expectGenericFailureOnly());
    malformed.unmount();

    // No token at all: generic, and nothing is sent.
    api.post.mockReset();
    const missing = renderAt("/accept");
    expectGenericFailureOnly();
    expect(api.post).not.toHaveBeenCalled();
    missing.unmount();

    // A swapped subject: the preview is valid but the backend refuses the
    // acceptance generically; the screen repeats that one message, no redirect.
    previewAnswers(PENDING);
    renderAt(`/accept#t=${TOKEN}`);
    await screen.findByTestId("invitation-masked-email");
    fireEvent.change(screen.getByLabelText(/Your email address/i), { target: { value: "jane@example.org" } });
    fireEvent.change(screen.getByLabelText(/Create password/i), { target: { value: STRONG_PASSWORD } });
    fireEvent.change(screen.getByLabelText(/Confirm password/i), { target: { value: STRONG_PASSWORD } });
    fireEvent.click(screen.getByRole("button", { name: /Accept Invitation/i }));
    await screen.findByText(GENERIC_INVALID_INVITATION_MESSAGE);
    expect(auth.signInInvitedUser).not.toHaveBeenCalled();
    expect(screen.getByTestId("location").textContent).toBe(`/accept#t=${TOKEN}`);
  });

  it("sends the fragment token only in POST bodies, never in a path or query", async () => {
    previewAnswers(PENDING);
    api.post.mockImplementation((url: string) =>
      Promise.resolve({
        data: url === "/onboarding/invitation/preview" ? PENDING : { success: true },
      }),
    );
    renderAt(`/accept#t=${TOKEN}`);
    await screen.findByTestId("invitation-masked-email");
    expect(api.post).toHaveBeenCalledWith("/onboarding/invitation/preview", { token: TOKEN });

    fireEvent.change(screen.getByLabelText(/Your email address/i), { target: { value: "Jane@Example.org" } });
    fireEvent.change(screen.getByLabelText(/Create password/i), { target: { value: STRONG_PASSWORD } });
    fireEvent.change(screen.getByLabelText(/Confirm password/i), { target: { value: STRONG_PASSWORD } });
    fireEvent.click(screen.getByRole("button", { name: /Accept Invitation/i }));

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/onboarding/invitation/accept", { invitationToken: TOKEN }),
    );
    expect(auth.signUpInvitedUser).toHaveBeenCalledWith({ email: "jane@example.org" }, STRONG_PASSWORD);
    expect(api.get).not.toHaveBeenCalled();
    for (const [url] of api.post.mock.calls) expect(String(url)).not.toContain(TOKEN);
  });

  it("shows school name, role label and the masked address only for a pending invitation", async () => {
    previewAnswers({
      ...PENDING,
      // A regressed backend must still not get these onto the screen.
      email: "jane.doe@example.org",
      username: "jdoe",
      display_name: "Jane Doe",
      expires_at: "2099-01-01T00:00:00Z",
      status: "pending",
    });
    renderAt(`/accept#t=${TOKEN}`);
    expect(await screen.findByTestId("invitation-school")).toHaveTextContent("Hill School");
    expect(screen.getByTestId("invitation-role")).toHaveTextContent("principal");
    expect(screen.getByTestId("invitation-masked-email")).toHaveTextContent("j***@example.org");
    expect(document.body.textContent).not.toContain("jane.doe");
    expect(document.body.textContent).not.toContain("jdoe");
    expect(document.body.textContent).not.toContain("Jane Doe");
    expect(document.body.textContent).not.toMatch(/expire/i);
  });

  it("refuses a typed address that cannot be the masked one before any sign-up", async () => {
    previewAnswers(PENDING);
    renderAt(`/accept#t=${TOKEN}`);
    await screen.findByTestId("invitation-masked-email");
    fireEvent.change(screen.getByLabelText(/Your email address/i), { target: { value: "mallory@evil.test" } });
    fireEvent.change(screen.getByLabelText(/Create password/i), { target: { value: STRONG_PASSWORD } });
    fireEvent.change(screen.getByLabelText(/Confirm password/i), { target: { value: STRONG_PASSWORD } });
    fireEvent.click(screen.getByRole("button", { name: /Accept Invitation/i }));
    expect(await screen.findByText("Enter the email address this invitation was sent to.")).toBeInTheDocument();
    expect(auth.signUpInvitedUser).not.toHaveBeenCalled();
    expect(api.post).not.toHaveBeenCalledWith("/onboarding/invitation/accept", expect.anything());
  });

  it("moves a legacy ?token= link into the fragment", async () => {
    previewAnswers(PENDING);
    renderAt(`/accept-invitation?token=${TOKEN}&utm=mail`);
    await waitFor(() =>
      expect(screen.getByTestId("location").textContent).toBe(`/accept-invitation?utm=mail#t=${TOKEN}`),
    );
    expect(api.post).toHaveBeenCalledWith("/onboarding/invitation/preview", { token: TOKEN });
  });

  it("moves a legacy path-token link into the fragment", async () => {
    previewAnswers(PENDING);
    renderAt(`/accept-invitation/${TOKEN}`);
    await waitFor(() =>
      expect(screen.getByTestId("location").textContent).toBe(`/accept-invitation#t=${TOKEN}`),
    );
    expect(api.get).not.toHaveBeenCalled();
  });

  it("a network failure is not presented as an invalid link", async () => {
    api.post.mockRejectedValue({ response: { status: 503 } });
    renderAt(`/accept#t=${TOKEN}`);
    expect(await screen.findByRole("button", { name: /Try again/i })).toBeInTheDocument();
    expect(screen.queryByText(GENERIC_INVALID_INVITATION_MESSAGE)).not.toBeInTheDocument();
  });

  it("token helpers parse and strip exactly the token", () => {
    expect(readFragmentToken(`#t=${TOKEN}`)).toBe(TOKEN);
    expect(readFragmentToken("#t=short")).toBeNull();
    expect(readFragmentToken("")).toBeNull();
    expect(stripLegacyTokenQuery(`?token=${TOKEN}&a=1`)).toBe("?a=1");
    expect(stripLegacyTokenQuery(`?token=${TOKEN}`)).toBe("");
    expect(stripLegacyTokenPath(`/accept-invitation/${TOKEN}`, TOKEN)).toBe("/accept-invitation");
  });
});
