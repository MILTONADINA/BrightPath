// INV-AUTHZ-321: BP-GLOBAL-AC-005 for BP-INVITATION-ISSUE-001 on its portal surface (the school
// invitation issue and revoke of profile row 10; FIRST_SCHOOL_PORTAL_V1 section 6 is online-only).
// A lost answer is indeterminate and only the user retries it, under the same intent; a refusal is
// definitive and rotates the intent; offline nothing is sent; nothing is kept in browser storage.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const post = vi.hoisted(() => vi.fn());
// The real client, error map and step-up broker run; only the HTTP transport is replaced.
vi.mock("@/lib/api/backendApi", () => ({ backendApi: { post, get: vi.fn() } }));

import { useInviteStaff } from "../useInviteStaff";

const VALUES = { organizationId: "o1", contactEmail: "a@school.example", ceilingRef: "c1" };
const ISSUED = { id: "inv-1", state: "pending", expires_at: "2026-12-20T00:00:00.000Z", version: 1, link_shown: false };
const lost = () => Object.assign(new Error("Network Error"), { code: "ERR_NETWORK" });
const refused = (status: number, code: string) => ({
  response: { status, data: { success: false, data: null, error: { code, message: "x" } }, headers: {} },
});

function setOnline(value: boolean) {
  Object.defineProperty(window.navigator, "onLine", { configurable: true, get: () => value });
}

function setup() {
  const client = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useInviteStaff(), { wrapper });
}

const intents = () => post.mock.calls.map(([, body]) => (body as { intent_id: string }).intent_id);
const keys = () =>
  post.mock.calls.map(([, , config]) => (config as { headers: Record<string, string> }).headers["Idempotency-Key"]);

describe("INV-AUTHZ-321 BP-GLOBAL-AC-005 BP-INVITATION-ISSUE-001: school invitation degraded states", () => {
  const onLine = Object.getOwnPropertyDescriptor(window.navigator, "onLine");
  let setItem: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    post.mockReset();
    setOnline(true);
    setItem = vi.spyOn(Storage.prototype, "setItem");
  });
  afterEach(() => {
    expect(setItem).not.toHaveBeenCalled();
    expect(localStorage.length + sessionStorage.length).toBe(0);
    vi.restoreAllMocks();
    if (onLine) Object.defineProperty(window.navigator, "onLine", onLine);
    else delete (window.navigator as unknown as Record<string, unknown>).onLine;
  });

  it("[INV-AUTHZ-321 BP-GLOBAL-AC-005] a lost issue answer is indeterminate, never retried by itself; the user retry reuses the intent", async () => {
    post.mockRejectedValueOnce(lost()).mockResolvedValueOnce({ data: ISSUED });
    const { result } = setup();
    act(() => result.current.submit(VALUES));
    await waitFor(() => expect(result.current.result).toMatchObject({ kind: "failed", action: "issue" }));
    expect(result.current.result).toMatchObject({ outcome: { kind: "indeterminate" } });
    await new Promise((r) => setTimeout(r, 50));
    expect(post).toHaveBeenCalledTimes(1);
    act(() => result.current.submit(VALUES));
    await waitFor(() => expect(result.current.result?.kind).toBe("issued"));
    expect(post).toHaveBeenCalledTimes(2);
    expect(post.mock.calls[0][0]).toBe("/identity/invitations");
    expect(intents()[1]).toBe(intents()[0]);
    expect(keys()).toEqual(intents());
  });

  it.each([
    ["RELEASE.OPERATION.DISABLED", 404, "denied"],
    ["IDENTITY.INVITATION.CONFLICT", 409, "conflict"],
  ])("[INV-AUTHZ-321 BP-GLOBAL-AC-005] a refused issue (%s, HTTP %s) is definitive: shown as %s, not retried, and the next attempt is a new intent", async (code, status, kind) => {
    post.mockRejectedValueOnce(refused(status, code)).mockResolvedValueOnce({ data: ISSUED });
    const { result } = setup();
    act(() => result.current.submit(VALUES));
    await waitFor(() => expect(result.current.result).toMatchObject({ kind: "failed", outcome: { kind } }));
    await new Promise((r) => setTimeout(r, 50));
    expect(post).toHaveBeenCalledTimes(1);
    act(() => result.current.submit(VALUES));
    await waitFor(() => expect(result.current.result?.kind).toBe("issued"));
    expect(intents()[1]).not.toBe(intents()[0]);
  });

  it("[INV-AUTHZ-321 BP-GLOBAL-AC-005] offline, a send is shown as offline and nothing is queued or replayed when the device returns", async () => {
    setOnline(false);
    const { result } = setup();
    act(() => result.current.submit(VALUES));
    await waitFor(() => expect(result.current.result).toMatchObject({ kind: "failed", outcome: { kind: "offline" } }));
    setOnline(true);
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    await new Promise((r) => setTimeout(r, 50));
    expect(post).not.toHaveBeenCalled();
  });

  it.each(["issue", "revoke", "reissue"])("[INV-AUTHZ-321] online to offline: %s refuses before transport and reconnect never replays", async (action) => {
    post.mockResolvedValueOnce({ data: ISSUED });
    const { result } = setup();
    act(() => result.current.submit(VALUES));
    await waitFor(() => expect(result.current.result?.kind).toBe("issued"));
    post.mockClear();
    setOnline(false);
    act(() => {
      window.dispatchEvent(new Event("offline"));
      if (action === "issue") result.current.submit(VALUES);
      else if (action === "revoke") result.current.revoke(ISSUED);
      else result.current.reissue(ISSUED);
    });
    await waitFor(() => expect(result.current.result).toMatchObject({ kind: "failed", action, outcome: { kind: "offline" } }));
    expect(post).not.toHaveBeenCalled();
    setOnline(true);
    act(() => window.dispatchEvent(new Event("online")));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(post).not.toHaveBeenCalled();
  });

  it.each(["issue", "revoke", "reissue"])("[INV-AUTHZ-321] %s checks current connectivity at mutation execution, even before an offline event", async (action) => {
    const { result } = setup();
    act(() => {
      if (action === "issue") result.current.submit(VALUES);
      else if (action === "revoke") result.current.revoke(ISSUED);
      else result.current.reissue(ISSUED);
      // The online render/caller is stale by the time the mutation executes.
      setOnline(false);
    });
    await waitFor(() => expect(result.current.result).toMatchObject({ kind: "failed", action, outcome: { kind: "offline" } }));
    expect(post).not.toHaveBeenCalled();
    setOnline(true);
    act(() => window.dispatchEvent(new Event("online")));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(post).not.toHaveBeenCalled();
  });

  it("[INV-AUTHZ-321 BP-GLOBAL-AC-005] a lost revoke answer is indeterminate and the user retry reuses the revoke intent", async () => {
    post
      .mockResolvedValueOnce({ data: ISSUED })
      .mockRejectedValueOnce(lost())
      .mockResolvedValueOnce({ data: { ...ISSUED, state: "revoked", version: 2 } });
    const { result } = setup();
    act(() => result.current.submit(VALUES));
    await waitFor(() => expect(result.current.result?.kind).toBe("issued"));
    act(() => result.current.revoke(ISSUED as never));
    await waitFor(() =>
      expect(result.current.result).toMatchObject({ kind: "failed", action: "revoke", outcome: { kind: "indeterminate" } }),
    );
    act(() => result.current.revoke(ISSUED as never));
    await waitFor(() => expect(result.current.result?.kind).toBe("revoked"));
    expect(post.mock.calls[1][0]).toBe("/identity/invitations/inv-1/revoke");
    expect(intents()[2]).toBe(intents()[1]);
    expect(intents()[1]).not.toBe(intents()[0]);
  });
});
