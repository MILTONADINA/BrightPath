/**
 * BP-INVITATION-ACCEPT-001 (feature 96 O-96-3, US-21.3, FR-019, FR-026,
 * ADR-005): the mailed invitation link `/accept#t=<token>&purpose=setup` is a
 * pre-principal ceremony. A person with no session must reach the setup page
 * through the REAL route table, while every other identity route stays behind
 * the protected tree. The token travels only in the URL fragment and in a
 * BFF request body; wrong account, malformed and expired links all end in the
 * one generic refusal.
 */
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const TOKEN = "ab".repeat(32);
const EMAIL = "invitee@school.example";
const PASSWORD = "Aa1!".repeat(4);

const auth = vi.hoisted(() => ({ user: null as null | { id: string } }));
const backend = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn() }));

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({
    user: auth.user,
    profile: null,
    isLoading: false,
    hasRole: () => false,
    hasAnyRole: () => false,
    refreshUserData: () => Promise.resolve(),
  }),
}));
vi.mock("@/hooks/useCapabilities", () => ({
  useCapabilities: () => ({
    canAccessRoute: () => true,
    getHomeRoute: () => "/dashboard",
    isCapabilityLoading: false,
  }),
}));
vi.mock("@/hooks/useOnboardingStatus", () => ({
  useOnboardingStatus: () => ({
    isLoading: false,
    shouldRedirect: false,
    redirectPath: null,
    error: null,
    refetch: () => undefined,
  }),
}));
vi.mock("@/hooks/useOnlineStatus", () => ({ useOnlineStatus: () => true }));
vi.mock("@/components/navigation/CommandMenu", () => ({ CommandMenu: () => null }));
vi.mock("@/pages/Auth", () => ({ default: () => <h1>Sign-in page</h1> }));
vi.mock("@/lib/api/backendApi", () => ({ backendApi: backend }));

import { AppRoutes } from "@/routes";
import { IDENTITY_INVITATION_REFUSAL_COPY } from "@/lib/api/identity/identity-error-map";

function LocationProbe() {
  const { pathname, search, hash } = useLocation();
  return <output data-testid="location">{JSON.stringify({ pathname, search, hash })}</output>;
}

function readLocation(): { pathname: string; search: string; hash: string } {
  return JSON.parse(screen.getByTestId("location").textContent ?? "{}");
}

function renderAt(entry: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[entry]}>
        <AppRoutes />
        <LocationProbe />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const SETUP_HEADING = { name: "Set your password and join" };
let fetchSpy: ReturnType<typeof vi.fn>;
const consoleSpies: Array<ReturnType<typeof vi.spyOn>> = [];

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

/** Everything the page could have persisted in web storage (keys and values). */
function storedText(): string {
  return [localStorage, sessionStorage]
    .flatMap((store) =>
      Array.from({ length: store.length }, (_unused, index) => store.key(index) ?? "").map(
        (key) => `${key}=${store.getItem(key) ?? ""}`,
      ),
    )
    .join("\n");
}

function loggedText(): string {
  return consoleSpies.flatMap((spy) => spy.mock.calls.map((call: unknown[]) => JSON.stringify(call))).join("\n");
}

beforeEach(() => {
  auth.user = null;
  localStorage.clear();
  sessionStorage.clear();
  backend.post.mockReset();
  backend.get.mockReset();
  fetchSpy = vi.fn(() => Promise.resolve(jsonResponse(400, { error: { code: "BAD_REQUEST" } })));
  vi.stubGlobal("fetch", fetchSpy);
  for (const method of ["log", "info", "warn", "error", "debug"] as const) {
    consoleSpies.push(vi.spyOn(console, method).mockImplementation(() => undefined));
  }
});

afterEach(() => {
  vi.unstubAllGlobals();
  consoleSpies.splice(0).forEach((spy) => spy.mockRestore());
});

describe("BP-INVITATION-ACCEPT-001 the acceptance ceremony is a public route", () => {
  it("a signed-out invitee opening the mailed setup link sees the setup page, not sign-in", async () => {
    renderAt(`/accept#t=${TOKEN}&purpose=setup`);

    expect(await screen.findByRole("heading", SETUP_HEADING)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Sign-in page" })).not.toBeInTheDocument();
    const where = readLocation();
    expect(where.pathname).toBe("/identity/accept");
    // The token stays in the fragment: never in the path or a query string.
    expect(where.search).toBe("");
    expect(where.pathname).not.toContain(TOKEN);
    expect(new URLSearchParams(where.hash.slice(1)).get("t")).toBe(TOKEN);
    // Opening the page sends nothing anywhere and persists nothing.
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(backend.post).not.toHaveBeenCalled();
    expect(storedText()).not.toContain(TOKEN);
  });

  it("an expired link sends the token only in the BFF body, then shows the generic refusal and no accept call", async () => {
    renderAt(`/accept#t=${TOKEN}&purpose=setup`);
    await screen.findByRole("heading", SETUP_HEADING);
    fireEvent.change(screen.getByLabelText(/your email address/i), { target: { value: EMAIL } });
    fireEvent.change(screen.getByLabelText(/create password/i), { target: { value: PASSWORD } });
    fireEvent.change(screen.getByLabelText(/confirm password/i), { target: { value: PASSWORD } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /set password & accept invitation/i }));
    });

    expect(await screen.findByText(IDENTITY_INVITATION_REFUSAL_COPY)).toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/v1/auth/web-session/setup/complete");
    expect(init.method).toBe("POST");
    expect(init.mode).toBe("same-origin");
    expect(init.referrer).toBeUndefined();
    expect(JSON.stringify(init.headers ?? {})).not.toContain(TOKEN);
    expect(JSON.parse(String(init.body))).toMatchObject({ token: TOKEN, contact_email: EMAIL });
    expect(backend.post).not.toHaveBeenCalled();
    expect(loggedText()).not.toContain(TOKEN);
    expect(storedText()).not.toContain(TOKEN);
  });

  it.each([
    ["missing", "/accept#purpose=setup"],
    ["malformed", `/accept#t=${"z".repeat(64)}&purpose=setup`],
    ["truncated", `/accept#t=${TOKEN.slice(1)}&purpose=setup`],
  ])("a %s token shows the generic refusal and makes no call", async (_label, entry) => {
    renderAt(entry);

    expect(await screen.findByText(IDENTITY_INVITATION_REFUSAL_COPY)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Sign-in page" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /accept invitation/i })).not.toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(backend.post).not.toHaveBeenCalled();
  });

  it("a signed-in different user gets the one generic refusal (FR-026 wrong account), no grant", async () => {
    auth.user = { id: "someone-else" };
    backend.post.mockRejectedValue({
      response: { status: 409, data: { error: { code: "IDENTITY.INVITATION.REFUSED" } }, headers: {} },
    });
    renderAt(`/accept#t=${TOKEN}`);

    const accept = await screen.findByRole("button", { name: /accept invitation/i });
    expect(fetchSpy).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.click(accept);
    });

    expect(await screen.findByText(IDENTITY_INVITATION_REFUSAL_COPY)).toBeInTheDocument();
    expect(backend.post).toHaveBeenCalledTimes(1);
    const [path, body] = backend.post.mock.calls[0] as [string, Record<string, unknown>];
    expect(path).toBe("/identity/invitations/accept");
    expect(path).not.toContain(TOKEN);
    expect(body).toEqual({ intent_id: expect.any(String), token: TOKEN });
    expect(readLocation().pathname).toBe("/identity/accept");
    expect(screen.queryByRole("button", { name: /continue/i })).not.toBeInTheDocument();
    expect(loggedText()).not.toContain(TOKEN);
    expect(storedText()).not.toContain(TOKEN);
  });

  it.each([
    "/identity/contexts",
    "/identity/account",
    "/identity/invitations",
    "/learners/learner-1/relationships",
  ])("%s still sends a signed-out visitor to sign-in", async (path) => {
    renderAt(path);

    await waitFor(() => expect(readLocation().pathname).toBe("/auth"));
    expect(await screen.findByRole("heading", { name: "Sign-in page" })).toBeInTheDocument();
    expect(backend.get).not.toHaveBeenCalled();
  });
});
