import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import en from "@/i18n/languages/en/common.json";
import {
  draftKey,
  PORTAL_CUSTODY_APPROVALS,
  type DraftScope,
  type PortalCustodyApproval,
} from "@/lib/offline/portal-offline-custody";
import { LocalDraftChip } from "@/components/offline/LocalDraftChip";
import { useCustodyDraft } from "@/components/offline/useCustodyDraft";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => {
      const value = key.split(".").reduce<unknown>((node, part) => (node as Record<string, unknown>)?.[part], en);
      return typeof value === "string" ? value : key;
    },
  }),
}));

// A test-only approval. Production PORTAL_CUSTODY_APPROVALS stays empty (O-27-2).
const TEST_APPROVALS: readonly PortalCustodyApproval[] = Object.freeze([
  { workflowId: "test-workflow", dataClass: "test-class", maxAgeHours: 24 },
]);
const NO_APPROVALS: readonly PortalCustodyApproval[] = Object.freeze([]);

const scopeA: DraftScope = { principalId: "p-a", tenantId: "t-1", organizationId: "o-1", workflowId: "test-workflow" };
const scopeB: DraftScope = { principalId: "p-b", tenantId: "t-1", organizationId: "o-1", workflowId: "test-workflow" };
const clock = () => 1_000_000;
const online = () => true;
const offline = () => false;
let intentCounter = 0;
const newIntentId = () => `intent-${++intentCounter}`;

function businessKeys(): string[] {
  const keys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i) ?? "");
  return keys;
}

beforeEach(() => {
  localStorage.clear();
  intentCounter = 0;
});
afterEach(() => localStorage.clear());

describe("FR-007 / US-27.2 approved local draft", () => {
  it("FR-007 release 1 approves no draft custody (O-27-2)", () => {
    expect(PORTAL_CUSTODY_APPROVALS).toEqual([]);
  });

  it("US-27.2 a workflow without a custody approval is denied and persists nothing", () => {
    const { result } = renderHook(() => useCustodyDraft(scopeA, "test-class", { approvals: NO_APPROVALS, clock }));
    expect(result.current.status).toBe("denied");
    expect(result.current.allowed).toBe(false);
    act(() => {
      expect(result.current.save({ name: "Learner record" })).toBe(false);
    });
    expect(businessKeys()).toEqual([]);
  });

  it("US-27.2 with the production (empty) approvals every workflow is denied", () => {
    const { result } = renderHook(() => useCustodyDraft(scopeA, "test-class"));
    expect(result.current.status).toBe("denied");
    act(() => {
      result.current.save({ name: "x" });
    });
    expect(businessKeys()).toEqual([]);
  });

  it("FR-007 an unbound scope reads and keeps nothing", () => {
    const partial = { ...scopeA, organizationId: "" };
    const { result } = renderHook(() => useCustodyDraft(partial, "test-class", { approvals: TEST_APPROVALS, clock }));
    expect(result.current.status).toBe("unbound");
    act(() => {
      expect(result.current.save({ name: "x" })).toBe(false);
    });
    expect(businessKeys()).toEqual([]);
  });

  it("FR-007 an approved draft is bound to principal, tenant and leaf school", () => {
    const { result } = renderHook(() => useCustodyDraft(scopeA, "test-class", { approvals: TEST_APPROVALS, clock }));
    act(() => {
      expect(result.current.save({ note: "hello" })).toBe(true);
    });
    expect(result.current.status).toBe("saved");
    expect(businessKeys()).toEqual([draftKey(scopeA)]);

    const other = renderHook(() => useCustodyDraft(scopeB, "test-class", { approvals: TEST_APPROVALS, clock }));
    expect(other.result.current.status).toBe("empty");
    expect(other.result.current.fields).toBeNull();
  });

  it("FR-007 losing the bound principal (sign-out) drops the draft from memory and reports purged", () => {
    const { result, rerender } = renderHook(
      ({ scope }: { scope: DraftScope | null }) => useCustodyDraft(scope, "test-class", { approvals: TEST_APPROVALS, clock }),
      { initialProps: { scope: scopeA as DraftScope | null } },
    );
    act(() => {
      result.current.save({ note: "hello" });
    });
    rerender({ scope: null });
    expect(result.current.status).toBe("purged");
    expect(result.current.fields).toBeNull();
  });

  it("US-27.2 reconnect does not submit; submit is a new online action with a fresh intent id", async () => {
    const action = vi.fn().mockResolvedValue(undefined);
    const { result } = renderHook(() =>
      useCustodyDraft(scopeA, "test-class", { approvals: TEST_APPROVALS, clock, isOnline: online, newIntentId }),
    );
    act(() => {
      result.current.save({ note: "hello" });
    });
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    expect(action).not.toHaveBeenCalled();

    let outcome: unknown;
    await act(async () => {
      outcome = await result.current.submit(action);
    });
    expect(outcome).toEqual({ submitted: true });
    expect(action).toHaveBeenCalledTimes(1);
    expect(action).toHaveBeenCalledWith({ fields: { note: "hello" }, intentId: "intent-1" });
    expect(result.current.status).toBe("empty");
    expect(businessKeys()).toEqual([]);
  });

  it("US-27.2 submit refuses while offline and keeps the draft local", async () => {
    const action = vi.fn().mockResolvedValue(undefined);
    const { result } = renderHook(() =>
      useCustodyDraft(scopeA, "test-class", { approvals: TEST_APPROVALS, clock, isOnline: offline, newIntentId }),
    );
    act(() => {
      result.current.save({ note: "hello" });
    });
    let outcome: unknown;
    await act(async () => {
      outcome = await result.current.submit(action);
    });
    expect(outcome).toEqual({ submitted: false, reason: "offline" });
    expect(action).not.toHaveBeenCalled();
    expect(businessKeys()).toEqual([draftKey(scopeA)]);
  });

  it("FR-007 a failed online submission keeps the draft and the retry gets a new intent id", async () => {
    const action = vi.fn().mockRejectedValueOnce(new Error("network")).mockResolvedValueOnce(undefined);
    const { result } = renderHook(() =>
      useCustodyDraft(scopeA, "test-class", { approvals: TEST_APPROVALS, clock, isOnline: online, newIntentId }),
    );
    act(() => {
      result.current.save({ note: "hello" });
    });
    await act(async () => {
      expect(await result.current.submit(action)).toEqual({ submitted: false, reason: "failed" });
    });
    expect(result.current.status).toBe("saved");
    await act(async () => {
      expect(await result.current.submit(action)).toEqual({ submitted: true });
    });
    expect(action.mock.calls.map(([s]) => s.intentId)).toEqual(["intent-1", "intent-2"]);
  });

  it("FR-007 discard is local only and sends nothing", () => {
    const { result } = renderHook(() => useCustodyDraft(scopeA, "test-class", { approvals: TEST_APPROVALS, clock }));
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    act(() => {
      result.current.save({ note: "hello" });
    });
    act(() => result.current.discard());
    expect(businessKeys()).toEqual([]);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});

describe("FR-007 / US-27.2 LocalDraftChip", () => {
  it("FR-007 a saved draft is visibly labelled as saved on this device only", () => {
    render(<LocalDraftChip status="saved" online onDiscard={vi.fn()} onSubmit={vi.fn()} />);
    expect(screen.getByText("Saved on this device only")).toBeInTheDocument();
    expect(screen.getByText("Saved on this device only. Submit when you are online.")).toBeInTheDocument();
  });

  it("US-27.2 Submit is disabled offline with a text explanation; Discard still works", () => {
    const onDiscard = vi.fn();
    const onSubmit = vi.fn();
    render(<LocalDraftChip status="saved" online={false} onDiscard={onDiscard} onSubmit={onSubmit} />);
    const submit = screen.getByRole("button", { name: "Submit" });
    expect(submit).toBeDisabled();
    const hint = screen.getByText(/Needs a connection to submit/);
    expect(submit.getAttribute("aria-describedby")).toBe(hint.id);
    fireEvent.click(screen.getByRole("button", { name: "Discard" }));
    expect(onDiscard).toHaveBeenCalledTimes(1);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("US-27.2 Submit online calls the caller's online action exactly once", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<LocalDraftChip status="saved" online onDiscard={vi.fn()} onSubmit={onSubmit} />);
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
  });

  it("US-27.2 reconnect alone never submits", () => {
    const onSubmit = vi.fn();
    const { rerender } = render(<LocalDraftChip status="saved" online={false} onDiscard={vi.fn()} onSubmit={onSubmit} />);
    rerender(<LocalDraftChip status="saved" online onDiscard={vi.fn()} onSubmit={onSubmit} />);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Submit" })).toBeEnabled();
  });

  it("US-27.2 denied, purged and error states are stated in text", () => {
    const { rerender } = render(<LocalDraftChip status="denied" online onDiscard={vi.fn()} onSubmit={vi.fn()} />);
    expect(screen.getByTestId("local-draft-denied")).toHaveTextContent("not saved on this device");
    rerender(<LocalDraftChip status="purged" online onDiscard={vi.fn()} onSubmit={vi.fn()} />);
    expect(screen.getByTestId("local-draft-purged")).toHaveTextContent("removed when you signed out");
    rerender(<LocalDraftChip status="error" online onDiscard={vi.fn()} onSubmit={vi.fn()} />);
    expect(screen.getByTestId("local-draft-error")).toHaveTextContent("Nothing was kept");
  });

  it("FR-007 empty and unbound states render nothing", () => {
    const { container, rerender } = render(<LocalDraftChip status="empty" online onDiscard={vi.fn()} onSubmit={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
    rerender(<LocalDraftChip status="unbound" online onDiscard={vi.fn()} onSubmit={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });
});
