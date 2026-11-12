/**
 * Feature 42 US-42.5 (AC BP-SESSION-LIST-AC-001): another principal's opaque
 * revoke reference returns 404; the portal reveals nothing about it, does not
 * end the caller's session and does not purge local state. The revoke carries
 * the CSRF proof, an Idempotency-Key and a matching body intent_id.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BffSessionsPanel } from "./BffSessionsPanel";
import { createBffSessionsClient } from "@/lib/web-session/bff-sessions-client";
import { clearCsrfProof, setCsrfProof } from "@/lib/web-session/csrf-proof";
import { SESSIONS_COPY } from "./use-bff-sessions";
import type { FetchLike } from "@/lib/web-session/bff-session-http";

const CSRF = "c".repeat(43);
const MINE = "mineRefAAAAAAAAAAAAAAAAAAAAAAAAA";
const FOREIGN = "qForeignRefBBBBBBBBBBBBBBBBBBBBB";
const respond = (status: number, json: unknown = null) => ({ status, json: async () => json }) as Response;

const page = {
  items: [
    { revoke_ref: MINE, surface: "web", device_class: "desktop", last_active_hour: "2026-11-12T09:00:00Z", current: true },
    { revoke_ref: FOREIGN, surface: "web", device_class: "mobile", last_active_hour: "2026-11-12T08:00:00Z", current: false },
  ],
  next_cursor: null,
};

describe("US-42.5 a foreign session reference is 404 and reveals nothing", () => {
  beforeEach(() => setCsrfProof(CSRF));
  afterEach(() => clearCsrfProof());

  it("client maps a plain 404 to not_found without ending the session", async () => {
    const fetch = vi.fn<FetchLike>(async () => respond(404, { error: { code: "AUTH.SESSION.NOT_FOUND" } }));
    const purge = vi.fn(async () => undefined);
    const reconcile = vi.fn(async () => undefined);
    const client = createBffSessionsClient({
      fetch,
      purge,
      reconcileEndedSession: reconcile,
      currentUserId: () => "user-p",
    });

    const result = await client.revoke({ revokeRef: FOREIGN, current: false });

    expect(result).toEqual({ outcome: "not_found", sessionEnded: false });
    expect(purge).not.toHaveBeenCalled();
    expect(reconcile).not.toHaveBeenCalled();
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe(`/api/v1/auth/web-session/sessions/${FOREIGN}/revoke`);
    expect(init.method).toBe("POST");
    const headers = init.headers as Record<string, string>;
    expect(headers["x-bp-csrf"]).toBe(CSRF);
    expect(headers.Authorization).toBeUndefined();
    const body = JSON.parse(String(init.body)) as { intent_id: string };
    expect(headers["Idempotency-Key"]).toBe(body.intent_id);
    expect(Object.keys(body)).toEqual(["intent_id"]);
  });

  it("a malformed reference is never sent", async () => {
    const fetch = vi.fn();
    const client = createBffSessionsClient({
      fetch,
      purge: async () => undefined,
      reconcileEndedSession: async () => undefined,
      currentUserId: () => null,
    });
    expect(await client.revoke({ revokeRef: "../other/revoke", current: false })).toEqual({
      outcome: "not_found",
      sessionEnded: false,
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("the panel shows a generic not-found message and keeps the caller signed in", async () => {
    const purge = vi.fn(async () => undefined);
    const reconcile = vi.fn(async () => undefined);
    const fetch = vi.fn(async (_url: string, init: RequestInit) =>
      init.method === "POST" ? respond(404, null) : respond(200, page),
    );
    const client = createBffSessionsClient({ fetch, purge, reconcileEndedSession: reconcile, currentUserId: () => "p" });
    const user = userEvent.setup();
    const { container } = render(<BffSessionsPanel client={client} />);

    const buttons = await screen.findAllByRole("button", { name: "Sign out this device" });
    await user.click(buttons[1]);
    await user.click(screen.getByRole("button", { name: "Yes, sign out" }));

    expect(await screen.findByText(SESSIONS_COPY.notFound)).toBeInTheDocument();
    expect(purge).not.toHaveBeenCalled();
    expect(reconcile).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Go to sign in" })).toBeNull();
    expect(container.innerHTML).not.toContain(FOREIGN);
    // The list is reloaded after the 404.
    await waitFor(() =>
      expect(fetch.mock.calls.filter(([, init]) => (init as RequestInit).method === "GET").length).toBe(2),
    );
  });
});
