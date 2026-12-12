// INV-SEC-218: the one-time invitation link lives in component state only: not in the mutation cache, not in browser storage.
import { describe, it, expect, vi, afterEach } from "vitest";
import type { ReactNode } from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const api = vi.hoisted(() => ({ issue: vi.fn(), revoke: vi.fn() }));
vi.mock("@/lib/api/identity/identity-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/identity/identity-api")>()),
  issueIdentityInvitation: api.issue,
  revokeIdentityInvitation: api.revoke,
}));

import { useInviteStaff } from "../useInviteStaff";

const ISSUED = {
  id: "inv-1",
  state: "pending",
  expires_at: "2026-12-20T00:00:00.000Z",
  version: 1,
  setup_link: "https://portal.example/accept#t=CANARY&purpose=setup",
  link_shown: true,
};
const VALUES = { organizationId: "o1", contactEmail: "a@school.example", ceilingRef: "c1" };

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
  window.sessionStorage.clear();
});

function setup() {
  const client = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, ...renderHook(() => useInviteStaff(), { wrapper }) };
}

describe("useInviteStaff one-time link", () => {
  it("keeps the link in hook state and out of the mutation cache and storage", async () => {
    api.issue.mockResolvedValue(ISSUED);
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    const { client, result, unmount } = setup();
    act(() => result.current.submit(VALUES));
    await waitFor(() => expect(result.current.result?.kind).toBe("issued"));
    expect(result.current.result).toMatchObject({ issued: { setup_link: ISSUED.setup_link } });
    expect(JSON.stringify(client.getMutationCache().getAll().map((m) => m.state))).not.toContain("CANARY");
    unmount();
    await waitFor(() => expect(client.getMutationCache().getAll()).toHaveLength(0));
    expect(JSON.stringify(client.getQueryCache().getAll())).not.toContain("CANARY");
    expect(setItem).not.toHaveBeenCalled();
  });

  it("drops the link from state when dismissed", async () => {
    api.issue.mockResolvedValue(ISSUED);
    const { result } = setup();
    act(() => result.current.submit(VALUES));
    await waitFor(() => expect(result.current.result?.kind).toBe("issued"));
    act(() => result.current.dismissLink());
    expect(JSON.stringify(result.current.result)).not.toContain("CANARY");
  });

  it("does not put a displayed link into revoke mutation variables", async () => {
    api.revoke.mockResolvedValue({ ...ISSUED, setup_link: undefined, state: "revoked", link_shown: false });
    const { client, result } = setup();
    act(() => result.current.revoke(ISSUED));
    await waitFor(() => expect(result.current.result?.kind).toBe("revoked"));
    expect(JSON.stringify(client.getMutationCache().getAll().map((m) => m.state))).not.toContain("CANARY");
  });
});
