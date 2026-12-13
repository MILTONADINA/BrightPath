// INV-SEC-221: a reissue shows the replacement link once, in hook state only, under its own intent.
import { describe, it, expect, vi, afterEach } from "vitest";
import type { ReactNode } from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const api = vi.hoisted(() => ({ issue: vi.fn(), revoke: vi.fn(), reissue: vi.fn() }));
vi.mock("@/lib/api/identity/identity-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/identity/identity-api")>()),
  issueIdentityInvitation: api.issue,
  revokeIdentityInvitation: api.revoke,
}));
vi.mock("@/lib/api/identity/identity-links-api", () => ({
  reissueIdentityInvitation: api.reissue,
}));

import { IdentityApiError } from "@/lib/api/identity/identity-api";
import { useInviteStaff } from "../useInviteStaff";

const PENDING = {
  id: "inv-1",
  state: "pending",
  expires_at: "2026-12-20T00:00:00.000Z",
  version: 3,
  link_shown: false,
};
const REPLACEMENT = {
  id: "inv-2",
  state: "pending",
  expires_at: "2026-12-21T00:00:00.000Z",
  version: 1,
  setup_link: "https://portal.example/accept#t=CANARY2&purpose=setup",
  link_shown: true,
};

afterEach(() => {
  vi.restoreAllMocks();
  api.reissue.mockReset();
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

describe("useInviteStaff reissue", () => {
  it("sends the pending row's id and version, then holds the replacement link in state only", async () => {
    api.reissue.mockResolvedValue(REPLACEMENT);
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    const { client, result, unmount } = setup();
    act(() => result.current.reissue(PENDING));
    await waitFor(() => expect(result.current.result?.kind).toBe("issued"));
    expect(api.reissue).toHaveBeenCalledWith("inv-1", {
      intent_id: expect.any(String),
      expected_version: 3,
    });
    expect(result.current.result).toMatchObject({ issued: { id: "inv-2", setup_link: REPLACEMENT.setup_link } });
    expect(JSON.stringify(client.getMutationCache().getAll().map((m) => m.state))).not.toContain("CANARY2");
    unmount();
    await waitFor(() => expect(client.getMutationCache().getAll()).toHaveLength(0));
    expect(JSON.stringify(client.getQueryCache().getAll())).not.toContain("CANARY2");
    expect(setItem).not.toHaveBeenCalled();
  });

  it("does not put an old displayed link into reissue mutation variables", async () => {
    api.reissue.mockResolvedValue({ ...PENDING, id: "inv-3" });
    const { client, result } = setup();
    act(() => result.current.reissue(REPLACEMENT));
    await waitFor(() => expect(result.current.result?.kind).toBe("issued"));
    expect(JSON.stringify(client.getMutationCache().getAll().map((m) => m.state))).not.toContain("CANARY2");
  });

  it("retries an unanswered reissue under the same intent and rotates after an answer", async () => {
    api.reissue
      .mockRejectedValueOnce(new IdentityApiError({}, "r1"))
      .mockResolvedValueOnce(REPLACEMENT)
      .mockResolvedValueOnce(REPLACEMENT);
    const { result } = setup();
    act(() => result.current.reissue(PENDING));
    await waitFor(() => expect(result.current.result?.kind).toBe("failed"));
    expect(result.current.result).toMatchObject({ action: "reissue", issued: PENDING });
    act(() => result.current.reissue(PENDING));
    await waitFor(() => expect(result.current.result?.kind).toBe("issued"));
    act(() => result.current.reissue(PENDING));
    await waitFor(() => expect(api.reissue).toHaveBeenCalledTimes(3));
    const intents = api.reissue.mock.calls.map(([, body]) => (body as { intent_id: string }).intent_id);
    expect(intents[1]).toBe(intents[0]);
    expect(intents[2]).not.toBe(intents[1]);
  });

  it("reports a stale version as a failed reissue and keeps the pending invitation", async () => {
    api.reissue.mockRejectedValue(
      new IdentityApiError({ response: { status: 409, data: { error: { code: "IDENTITY.INVITATION.CONFLICT" } } } }, "r2"),
    );
    const { result } = setup();
    act(() => result.current.reissue(PENDING));
    await waitFor(() => expect(result.current.result?.kind).toBe("failed"));
    expect(result.current.result).toMatchObject({
      action: "reissue",
      outcome: { kind: "conflict" },
      issued: PENDING,
    });
  });
});
