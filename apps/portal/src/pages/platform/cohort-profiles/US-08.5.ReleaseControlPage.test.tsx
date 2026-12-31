import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({ useIsOperationAdmitted: (op: string) => op.endsWith('.read') }));

/**
 * US-08.5 (feature 08, BP-RELEASE-TRUST-001, Screen Requirements): the
 * platform Release Control page is read-only with state, transition history,
 * receipts and "verification failed" reason codes; cursor pagination at
 * limit <= 100; denied for non-platform callers; no action control renders.
 */
const mockGet = vi.fn();
vi.mock("@/lib/api/backend-api-client", () => ({
  backendApi: { get: (...args: unknown[]) => mockGet(...args) },
}));
let online = true;
vi.mock("@/hooks/useOnlineStatus", () => ({ useOnlineStatus: () => online }));
vi.mock("@/components/shared/PageHeader", () => ({
  PageHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}));

import ReleaseControlPage from "./ReleaseControlPage";

const D = (c: string) => c.repeat(64);
const manifest = (id: string, sequence: number) => ({
  id,
  environment: "staging",
  sequence,
  manifest_digest: D("a"),
  predecessor_digest: null,
  cohort_key: "first-school",
  profile_key: "first-school-portal-v1",
  profile_version: 2,
  state: "ACTIVE",
  created_at: "2026-11-10T00:00:00Z",
  state_changed_at: "2026-11-11T00:00:00Z",
  transitions: [
    { from_state: null, to_state: "ADMITTED", receipt_digest: D("b"), created_at: "2026-11-10T00:00:00Z" },
    { from_state: "ADMITTED", to_state: "ACTIVE", receipt_digest: D("c"), created_at: "2026-11-11T00:00:00Z" },
  ],
});

function route(manifests: unknown[], cohorts: unknown) {
  mockGet.mockImplementation((url: string, config?: { params?: { cursor?: string } }) => {
    if (url === "/control/manifests") {
      const page = config?.params?.cursor ? manifests[1] : manifests[0];
      return page instanceof Error ? Promise.reject(page) : Promise.resolve({ data: page });
    }
    if (url === "/control/cohorts") return Promise.resolve({ data: cohorts });
    return Promise.reject(new Error(`unexpected ${url}`));
  });
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ReleaseControlPage />
    </QueryClientProvider>,
  );
}

const emptyCohorts = { items: [], next_cursor: null };

describe("US-08.5 Release Control page", () => {
  beforeEach(() => {
    mockGet.mockReset();
    online = true;
  });

  it("shows state, transition history with receipts and verification-failure reason codes, read-only", async () => {
    route(
      [{
        items: [manifest("m1", 6)],
        next_cursor: null,
        verification_failures: [
          { action: "release.manifest.refused", outcome_code: "RELEASE.PROVENANCE.BROKEN", created_at: "2026-11-12T00:00:00Z" },
        ],
      }],
      { items: [{ id: "c1", cohort_key: "first-school", tenant_id: "t-1", status: "ACTIVE", created_at: "2026-11-01T00:00:00Z" }], next_cursor: null },
    );
    renderPage();
    const row = (await screen.findByRole("rowheader", { name: "6" })).closest("tr") as HTMLElement;
    expect(within(row).getByText("ACTIVE")).toBeInTheDocument();
    expect(within(row).getByText(/ADMITTED to ACTIVE/)).toBeInTheDocument();
    expect(within(row).getByText(`Receipt ${D("c")}`)).toBeInTheDocument();
    expect(screen.getByText(/Verification failed: Branch ancestry or CI receipt not verified/)).toBeInTheDocument();
    expect(screen.getByText(/reason code RELEASE.PROVENANCE.BROKEN/)).toBeInTheDocument();
    expect(await screen.findByText("first-school", { selector: "th" })).toBeInTheDocument();
    for (const name of [/activate/i, /suspend/i, /revoke/i, /admit/i, /edit/i, /rollback/i]) {
      expect(screen.queryByRole("button", { name })).toBeNull();
    }
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(mockGet).toHaveBeenCalledWith("/control/manifests", { params: { limit: 25 } });
  });

  it("pages by cursor with limit <= 100 through a keyboard-reachable control", async () => {
    route(
      [
        { items: [manifest("m2", 7)], next_cursor: "m2", verification_failures: [] },
        { items: [manifest("m1", 6)], next_cursor: null, verification_failures: [] },
      ],
      emptyCohorts,
    );
    renderPage();
    const more = await screen.findByRole("button", { name: "Load more manifests" });
    await userEvent.setup().click(more);
    expect(await screen.findByRole("rowheader", { name: "6" })).toBeInTheDocument();
    const params = mockGet.mock.calls.filter(([u]) => u === "/control/manifests").map(([, c]) => c.params);
    expect(params).toEqual([{ limit: 25 }, { limit: 25, cursor: "m2" }]);
    expect(params.every((p) => p.limit <= 100)).toBe(true);
    expect(screen.queryByRole("button", { name: "Load more manifests" })).toBeNull();
  });

  it("shows empty states with no manifest and no cohort member", async () => {
    route([{ items: [], next_cursor: null, verification_failures: [] }], emptyCohorts);
    renderPage();
    expect(await screen.findByText("No manifests")).toBeInTheDocument();
    expect(await screen.findByText("No cohort members")).toBeInTheDocument();
    expect(screen.getByText("No verification failure recorded.")).toBeInTheDocument();
  });

  it("is denied for a non-platform caller", async () => {
    const denied = Object.assign(new Error("denied"), {
      response: { status: 403, data: { error: { code: "PROFILE.CAPABILITY.NOT_GRANTED" } } },
    });
    mockGet.mockRejectedValue(denied);
    renderPage();
    await waitFor(() => expect(screen.getAllByText("Access denied").length).toBeGreaterThanOrEqual(1));
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("shows an error state with retry and a loading state", async () => {
    mockGet.mockReturnValueOnce(new Promise(() => undefined));
    mockGet.mockRejectedValue({ response: { status: 500, data: {} } });
    renderPage();
    expect(screen.getByText("Loading manifests")).toBeInTheDocument();
    expect(await screen.findByText("Could not load")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });

  it("is online-only: offline renders no data and makes no request", () => {
    online = false;
    renderPage();
    expect(screen.getByText(/You are offline/)).toBeInTheDocument();
    expect(mockGet).not.toHaveBeenCalled();
  });
});
