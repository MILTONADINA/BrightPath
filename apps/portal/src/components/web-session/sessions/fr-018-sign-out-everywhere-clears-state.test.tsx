/**
 * Feature 42 FR-018 (AC BP-BLUEPRINT-0154-R01-AC-001, BP-BLUEPRINT-0381-R03-AC-001):
 * "Sign out everywhere" and "Sign out this device" on the current session
 * clear permitted local private state, keep policy-required unsynced work
 * under custody quarantine (inaccessible to the next principal), reconcile the
 * cookie-backed session, reconcile a lost response to the same intent, and
 * show the revoked notice with content locked.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BffSessionsPanel } from "./BffSessionsPanel";
import { createBffSessionsClient } from "@/lib/web-session/bff-sessions-client";
import { BFF_COPY } from "@/lib/web-session/bff-session-types";
import { clearCsrfProof, getCsrfProof, setCsrfProof } from "@/lib/web-session/csrf-proof";
import { purgeLocalPrivateState } from "@/lib/web-session/local-private-state";
import {
  CUSTODY_QUARANTINE_KEY,
  canPrincipalAccessCustodyStore,
  resetCustodyRegistryForTest,
  registerCustodyStore,
} from "@/lib/web-session/custody-quarantine";
import type { FetchLike } from "@/lib/web-session/bff-session-http";

const USER = "20000000-0000-4000-8000-00000000000a";
const NEXT = "20000000-0000-4000-8000-00000000000b";
const CSRF = "Z".repeat(43);
const REF = "currentRefAAAAAAAAAAAAAAAAAAAAAA";
const RESUME_KEY = "onboarding_draft_policy-required-fixture";
const respond = (status: number, json: unknown = null) => ({ status, json: async () => json }) as Response;

const page = {
  items: [{ revoke_ref: REF, surface: "web", device_class: "desktop", last_active_hour: "2026-11-12T09:00:00Z", current: true }],
  next_cursor: null,
};

function realPurge() {
  return vi.fn((reason: Parameters<typeof purgeLocalPrivateState>[0]["reason"], ownerUserId: string | null) =>
    purgeLocalPrivateState({ reason, ownerUserId, queryClient: { clear: vi.fn() } }),
  );
}

describe("FR-018 sign out everywhere clears local state and keeps custody", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    resetCustodyRegistryForTest();
    registerCustodyStore({ name: RESUME_KEY, kind: "sessionStorage-prefix" });
    setCsrfProof(CSRF);
    localStorage.setItem("authContext_roles_x", "[\"admin\"]");
    sessionStorage.setItem("onboarding_draft_1", "{}");
    sessionStorage.setItem(RESUME_KEY, "{\"intent\":\"pending\"}");
    localStorage.setItem("theme", "dark");
  });
  afterEach(() => clearCsrfProof());

  it("revoke-all posts intent + Idempotency-Key + CSRF, purges private state and keeps custody locked", async () => {
    const fetch = vi.fn<FetchLike>(async () => respond(200, { revoked: true }));
    const purge = realPurge();
    const reconcile = vi.fn(async () => undefined);
    const client = createBffSessionsClient({ fetch, purge, reconcileEndedSession: reconcile, currentUserId: () => USER });

    const result = await client.revokeAll();

    expect(result).toEqual({ outcome: "revoked", sessionEnded: true });
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe("/api/v1/auth/web-session/sessions/revoke-all");
    const headers = init.headers as Record<string, string>;
    expect(headers["x-bp-csrf"]).toBe(CSRF);
    expect(headers["Idempotency-Key"]).toBe(JSON.parse(String(init.body)).intent_id);
    expect(purge).toHaveBeenCalledWith("revoked", USER);
    expect(reconcile).toHaveBeenCalledTimes(1);

    expect(getCsrfProof()).toBeNull();
    expect(localStorage.getItem("authContext_roles_x")).toBeNull();
    expect(sessionStorage.getItem("onboarding_draft_1")).toBeNull();
    expect(localStorage.getItem("theme")).toBe("dark");
    // Policy-required unsynced work is preserved, fenced, and closed to the next principal.
    expect(sessionStorage.getItem(RESUME_KEY)).not.toBeNull();
    expect(localStorage.getItem(CUSTODY_QUARANTINE_KEY)).not.toContain(USER);
    expect(await canPrincipalAccessCustodyStore("sessionStorage-prefix", RESUME_KEY, NEXT)).toBe(false);
  });

  it("a lost response is retried once with the same intent, then purges as unconfirmed", async () => {
    const fetch = vi.fn<FetchLike>(async () => {
      throw new TypeError("network");
    });
    const purge = vi.fn(async () => undefined);
    const reconcile = vi.fn(async () => undefined);
    const client = createBffSessionsClient({ fetch, purge, reconcileEndedSession: reconcile, currentUserId: () => USER });

    expect(await client.revokeAll()).toEqual({ outcome: "unconfirmed", sessionEnded: true });
    expect(fetch).toHaveBeenCalledTimes(2);
    const keys = fetch.mock.calls.map(([, init]) => init.headers as Record<string, string>);
    expect(keys[0]["Idempotency-Key"]).toBe(keys[1]["Idempotency-Key"]);
    expect(purge).toHaveBeenCalledWith("revoked", USER);
    expect(reconcile).toHaveBeenCalledTimes(1);
  });

  it("a disabled revoke-all does not purge or end the session", async () => {
    const fetch = vi.fn(async () => respond(501, null));
    const purge = vi.fn(async () => undefined);
    const client = createBffSessionsClient({ fetch, purge, reconcileEndedSession: vi.fn(), currentUserId: () => USER });
    expect(await client.revokeAll()).toEqual({ outcome: "disabled", sessionEnded: false });
    expect(purge).not.toHaveBeenCalled();
  });

  it("the panel signs out everywhere even when the list is disabled and shows the revoked notice", async () => {
    const purge = realPurge();
    const reconcile = vi.fn(async () => undefined);
    const fetch = vi.fn(async (_url: string, init: RequestInit) =>
      init.method === "POST" ? respond(204) : respond(501, null),
    );
    const client = createBffSessionsClient({ fetch, purge, reconcileEndedSession: reconcile, currentUserId: () => USER });
    const user = userEvent.setup();
    render(<BffSessionsPanel client={client} onSignIn={vi.fn()} />);

    await screen.findByTestId("bff-sessions-not-available");
    await user.click(screen.getByRole("button", { name: "Sign out everywhere" }));
    await user.click(screen.getByRole("button", { name: "Yes, sign out everywhere" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(BFF_COPY.reauth);
    expect(screen.getByRole("button", { name: "Go to sign in" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Sign out everywhere" })).toBeNull();
    expect(purge).toHaveBeenCalledWith("revoked", USER);
    expect(reconcile).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem("authContext_roles_x")).toBeNull();
    expect(sessionStorage.getItem(RESUME_KEY)).not.toBeNull();
  });

  it("signing out the current device ends this session and locks the list", async () => {
    const purge = vi.fn(async () => undefined);
    const reconcile = vi.fn(async () => undefined);
    const fetch = vi.fn(async (_url: string, init: RequestInit) =>
      init.method === "POST" ? respond(200, {}) : respond(200, page),
    );
    const client = createBffSessionsClient({ fetch, purge, reconcileEndedSession: reconcile, currentUserId: () => USER });
    const user = userEvent.setup();
    render(<BffSessionsPanel client={client} onSignIn={vi.fn()} />);

    await user.click(await screen.findByRole("button", { name: "Sign out this device" }));
    await user.click(screen.getByRole("button", { name: "Yes, sign out" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(BFF_COPY.reauth);
    expect(screen.queryByText("Computer")).toBeNull();
    expect(purge).toHaveBeenCalledWith("revoked", USER);
    expect(reconcile).toHaveBeenCalledTimes(1);
    const post = fetch.mock.calls.find(([, init]) => (init as RequestInit).method === "POST");
    expect(post?.[0]).toBe(`/api/v1/auth/web-session/sessions/${REF}/revoke`);
  });
});
