/**
 * US-72.1 portal behaviour (written, not run: owner order 2026-11-10).
 * Provider profile (operator/admin): each operation shows every required
 * input as present or missing and the reason it is disabled; no "enable"
 * control exists unless every input is present (and there is none at all in
 * this screen: enablement is a signed release-profile act, ADR-007).
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement } from "react";
import { backendApi } from "@/lib/api/backendApi";
import VideoProviderProfile, { type VideoApprovalInput, type VideoOperationStatus } from "./VideoProviderProfile";
import { INPUT_LABEL } from "./VideoProviderProfile.helpers";

vi.mock("@/lib/api/backendApi", () => ({ backendApi: { get: vi.fn(), post: vi.fn() } }));

const ALL_INPUTS = Object.keys(INPUT_LABEL) as VideoApprovalInput[];

function status(operation: VideoOperationStatus["operation"], overrides: Partial<VideoOperationStatus> = {}): VideoOperationStatus {
  return {
    operation,
    enabled: false,
    evidence_recorded: true,
    release_profile_listed: true,
    kill_switch_tripped: false,
    missing: [],
    present: [...ALL_INPUTS],
    ...overrides,
  };
}

function renderWithQuery(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

function mockProfile(operations: VideoOperationStatus[]) {
  vi.mocked(backendApi.get).mockResolvedValueOnce({
    data: { organization_id: "11111111-1111-4111-8111-111111111111", operations },
  });
}

describe("US-72.1 Approve each video operation independently", () => {
  beforeEach(() => {
    vi.mocked(backendApi.get).mockReset();
  });

  it("US-72.1: reads the profile from NestJS only", async () => {
    mockProfile([status("schedule")]);
    renderWithQuery(<VideoProviderProfile />);
    await screen.findByTestId("video-operation-schedule");
    expect(backendApi.get).toHaveBeenCalledWith("/integrations/video/profile");
  });

  it("BP-BLUEPRINT-0663-AC-001: an installed SDK with no evidence enables nothing and names every missing input", async () => {
    const none = { evidence_recorded: false, release_profile_listed: false, missing: [...ALL_INPUTS], present: [] };
    mockProfile([status("schedule", none), status("join", none), status("record", none)]);
    renderWithQuery(<VideoProviderProfile />);

    for (const op of ["schedule", "join", "record"] as const) {
      const row = await screen.findByTestId(`video-operation-${op}`);
      const scoped = within(row);
      expect(scoped.getAllByText("Disabled").length).toBeGreaterThan(0);
      expect(scoped.getByText("Disabled: no approval evidence is recorded.")).toBeInTheDocument();
      expect(scoped.getAllByText("Missing")).toHaveLength(ALL_INPUTS.length);
      expect(scoped.queryAllByText("Present")).toHaveLength(0);
      for (const input of ALL_INPUTS) expect(scoped.getByText(INPUT_LABEL[input])).toBeInTheDocument();
    }
  });

  it("US-72.1: each omitted input independently keeps only its own operation disabled", async () => {
    expect(ALL_INPUTS.length).toBeGreaterThan(0);
    for (const omitted of ALL_INPUTS) {
      vi.mocked(backendApi.get).mockReset();
      mockProfile([
        status("schedule", { missing: [omitted], present: ALL_INPUTS.filter((i) => i !== omitted) }),
        status("join", { enabled: true }),
      ]);
      const { unmount } = renderWithQuery(<VideoProviderProfile />);
      const schedule = within(await screen.findByTestId("video-operation-schedule"));
      expect(schedule.getByText("Disabled: 1 required input(s) missing.")).toBeInTheDocument();
      expect(schedule.getAllByText("Missing")).toHaveLength(1);
      expect(schedule.getAllByText("Present")).toHaveLength(ALL_INPUTS.length - 1);
      const join = within(screen.getByTestId("video-operation-join"));
      expect(join.getAllByText("Enabled").length).toBeGreaterThan(0);
      expect(join.queryAllByText("Missing")).toHaveLength(0);
      unmount();
    }
  });

  it("US-72.1: a listed operation outside the signed profile or behind a tripped kill switch states that reason", async () => {
    mockProfile([
      status("schedule", { release_profile_listed: false, missing: ["release_profile"] }),
      status("record", { kill_switch_tripped: true }),
    ]);
    renderWithQuery(<VideoProviderProfile />);
    expect(
      within(await screen.findByTestId("video-operation-schedule")).getByText(
        "Disabled: the approved release profile does not list this operation.",
      ),
    ).toBeInTheDocument();
    expect(
      within(screen.getByTestId("video-operation-record")).getByText("Disabled: the kill switch is tripped."),
    ).toBeInTheDocument();
  });

  it("US-72.1: there is no enable control, even when inputs are missing or all present", async () => {
    mockProfile([status("schedule", { missing: ["account"] }), status("join", { enabled: true })]);
    renderWithQuery(<VideoProviderProfile />);
    await screen.findByTestId("video-operation-schedule");
    expect(screen.queryByRole("button", { name: /enable/i })).toBeNull();
    expect(screen.queryByRole("switch")).toBeNull();
    expect(screen.queryByRole("checkbox")).toBeNull();
  });

  it("US-72.1: a denied caller sees a neutral state with no operation or evidence detail", async () => {
    vi.mocked(backendApi.get).mockRejectedValueOnce({
      response: { status: 403, data: { code: "LMS.VIDEO.CAPABILITY_NOT_GRANTED" } },
    });
    renderWithQuery(<VideoProviderProfile />);
    await waitFor(() => expect(screen.getByTestId("video-profile-denied")).toBeInTheDocument());
    expect(screen.queryByRole("table")).toBeNull();
    for (const input of ALL_INPUTS) expect(screen.queryByText(INPUT_LABEL[input])).toBeNull();
  });

  it("US-72.1: a disabled release operation shows not-available; other failures show a retryable error", async () => {
    vi.mocked(backendApi.get).mockRejectedValueOnce({
      response: { status: 404, data: { code: "RELEASE.OPERATION.DISABLED" } },
    });
    const first = renderWithQuery(<VideoProviderProfile />);
    expect(await screen.findByTestId("video-profile-unavailable")).toHaveTextContent(
      "Video lessons are not available in this release.",
    );
    expect(screen.queryByTestId("video-profile-error")).toBeNull();
    expect(screen.queryByTestId("video-profile-empty")).toBeNull();
    expect(screen.queryByRole("table")).toBeNull();
    first.unmount();

    vi.mocked(backendApi.get).mockRejectedValueOnce(new Error("network"));
    renderWithQuery(<VideoProviderProfile />);
    expect(await screen.findByTestId("video-profile-error")).toHaveTextContent(
      "We could not load the approval status. Check your connection and try again.",
    );
    expect(screen.queryByTestId("video-profile-unavailable")).toBeNull();
    expect(screen.queryByTestId("video-profile-empty")).toBeNull();
    expect(backendApi.get).toHaveBeenCalledTimes(2);
    expect(backendApi.get).toHaveBeenNthCalledWith(2, "/integrations/video/profile");
  });

  it("US-72.1: an empty profile shows the empty state", async () => {
    mockProfile([]);
    renderWithQuery(<VideoProviderProfile />);
    await screen.findByTestId("video-profile-empty");
    expect(screen.queryByRole("table")).toBeNull();
  });
});
