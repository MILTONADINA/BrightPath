/**
 * Feature 42 FR-011 (AC BP-SESSION-LIST-AC-001; requirement BP-SESSION-LIST-001):
 * the session list exposes only approved privacy-safe metadata (device class,
 * surface, coarse hour) and an opaque revoke reference that is never rendered;
 * raw credentials, IP address, user agent and ids are dropped; the list is
 * paginated at 100 or fewer; a disabled list (V1) renders "not available"
 * while "Sign out everywhere" stays usable.
 */
import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { BffSessionsPanel } from "./BffSessionsPanel";
import {
  BFF_SESSIONS_MAX_LIMIT,
  createBffSessionsClient,
  parseSessionPage,
} from "@/lib/web-session/bff-sessions-client";
import { SESSIONS_COPY } from "./use-bff-sessions";
import type { FetchLike } from "@/lib/web-session/bff-session-http";

const REF_CURRENT = "curRefAAAAAAAAAAAAAAAAAAAAAAAAAA";
const REF_OTHER = "othRefBBBBBBBBBBBBBBBBBBBBBBBBBB";
const respond = (status: number, json: unknown = null) => ({ status, json: async () => json }) as Response;

const leakyPage = {
  items: [
    {
      revoke_ref: REF_CURRENT,
      surface: "web",
      device_class: "desktop",
      last_active_hour: "2026-11-12T14:37:21.123Z",
      current: true,
      ip_address: "203.0.113.7",
      user_agent: "Mozilla/5.0 (Leaky UA) Chrome/130",
      session_id: "4f7d2c1a-0000-4000-8000-000000000001",
      access_token: "eyJhbGciOiJIUzI1NiJ9.leak.sig",
      refresh_token: "refresh-leak",
    },
    {
      revoke_ref: REF_OTHER,
      surface: "native",
      device_class: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)",
      last_active_hour: "2026-11-11T08:05:00Z",
      current: false,
    },
    { revoke_ref: "short", surface: "web", device_class: "mobile", current: false },
  ],
  next_cursor: "cursor_2",
};

function clientFor(fetch: FetchLike) {
  return createBffSessionsClient({
    fetch,
    currentUserId: () => null,
    purge: async () => undefined,
    reconcileEndedSession: async () => undefined,
  });
}

describe("FR-011 privacy-safe session list", () => {
  it("projects only the allowlisted fields and drops malformed items", () => {
    const page = parseSessionPage(leakyPage);
    expect(page?.items).toHaveLength(2);
    for (const item of page!.items) {
      expect(Object.keys(item).sort()).toEqual(
        ["current", "deviceClass", "lastActiveHour", "revokeRef", "surface"].sort(),
      );
    }
    // A user agent in device_class is never kept: closed vocabulary only.
    expect(page!.items[1].deviceClass).toBe("unknown");
    // Time is truncated to the hour.
    expect(page!.items[0].lastActiveHour?.toISOString()).toBe("2026-11-12T14:00:00.000Z");
    expect(page!.nextCursor).toBe("cursor_2");
  });

  it("caps a page at 100 items and requests limit <= 100 without a CSRF header", async () => {
    const many = Array.from({ length: 150 }, (_, i) => ({
      revoke_ref: `ref${String(i).padStart(20, "0")}`,
      surface: "web",
      device_class: "desktop",
      last_active_hour: "2026-11-12T10:00:00Z",
      current: false,
    }));
    expect(parseSessionPage({ items: many, next_cursor: null })?.items).toHaveLength(BFF_SESSIONS_MAX_LIMIT);

    const fetch = vi.fn<FetchLike>(async () => respond(200, { items: [], next_cursor: null }));
    await clientFor(fetch).list({ limit: 500 });
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe("/api/v1/auth/web-session/sessions?limit=100");
    expect(init.method).toBe("GET");
    // ADR-005 / FR-007 transport: the BFF cookie is carried with
    // credentials: 'include' (see fr-007-provider-token-canary, us-42-3).
    expect(init.credentials).toBe("include");
    // The browser itself must refuse to send the session cookie anywhere but this origin.
    expect(init.mode).toBe("same-origin");
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBeUndefined();
    expect(headers["x-bp-csrf"]).toBeUndefined();
  });

  it("renders device class and coarse time but never IP, user agent, ids, refs or tokens", async () => {
    const fetch = vi.fn(async () => respond(200, leakyPage));
    const { container } = render(<BffSessionsPanel client={clientFor(fetch)} />);

    expect(await screen.findByText("Computer")).toBeInTheDocument();
    expect(screen.getByText("Unknown device")).toBeInTheDocument();
    expect(screen.getByText("This device")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Sign out this device" })).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Sign out everywhere" })).toBeEnabled();

    const html = container.innerHTML;
    for (const secret of [
      "203.0.113.7",
      "Mozilla",
      "Leaky UA",
      "iPhone",
      "4f7d2c1a",
      "eyJhbGciOiJIUzI1NiJ9",
      "refresh-leak",
      REF_CURRENT,
      REF_OTHER,
      ":37",
    ]) {
      expect(html).not.toContain(secret);
    }
    expect(screen.queryByText(/IP/)).toBeNull();
  });

  it("renders a not-available state for a disabled list while sign out everywhere still works", async () => {
    const fetch = vi.fn(async () =>
      respond(404, { error: { code: "RELEASE.OPERATION.DISABLED", message: "Not found" } }),
    );
    render(<BffSessionsPanel client={clientFor(fetch)} />);

    expect(await screen.findByTestId("bff-sessions-not-available")).toHaveTextContent(
      SESSIONS_COPY.listDisabled,
    );
    expect(screen.queryByRole("button", { name: "Sign out this device" })).toBeNull();
    await waitFor(() => expect(screen.getByRole("button", { name: "Sign out everywhere" })).toBeEnabled());
  });

  it("treats 501 and an absent route as disabled (deny by default)", async () => {
    for (const status of [501, 404]) {
      const fetch = vi.fn(async () => respond(status, null));
      expect(await clientFor(fetch).list()).toEqual({ kind: "disabled" });
    }
  });
});
