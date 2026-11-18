/**
 * US-95.2 (BP-BLUEPRINT-0486-AC-001) portal behaviour: operator Schedules page.
 * Written per the 2026-11-10 owner order; not yet run.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("@/lib/api/backendApi", () => ({ backendApi: { get: mocks.get, post: mocks.post } }));
vi.mock("@/lib/api/backend-api-client", () => ({ backendApi: { get: mocks.get, post: mocks.post } }));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (_key: string, opts?: Record<string, unknown>) =>
      String(opts?.defaultValue ?? _key).replace(/\{\{(\w+)\}\}/g, (_m, k: string) => String(opts?.[k] ?? "")),
  }),
}));

import JobSchedulesPage from "./JobSchedulesPage";
import type { SchedulePolicy } from "./jobSchedulesApi";
import { diffVersions } from "./scheduleVersions";

function policy(overrides: Partial<SchedulePolicy> = {}): SchedulePolicy {
  return {
    policy_key: "job-drain",
    version: 3,
    timezone: "Africa/Nairobi",
    calendar_ref: null,
    local_times: ["06:30"],
    weekdays: [],
    gap_rule: "shift_forward",
    repeated_hour_rule: "first",
    misfire_rule: "catch_up_one",
    misfire_grace_seconds: 300,
    overlap_rule: "forbid",
    max_work: 50,
    fairness_rule: "none",
    tenant_share_percent: null,
    starvation_bound_seconds: null,
    enabled: true,
    effective_at: "2030-01-01T03:30:00.000Z",
    reason: "initial",
    last_run_at: "2030-01-02T03:30:00.000Z",
    last_run_status: "completed",
    ...overrides,
  };
}

function httpError(status: number, code?: string) {
  return Object.assign(new Error(`HTTP ${status}`), {
    response: { status, data: code ? { error: { code } } : {} },
  });
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <JobSchedulesPage />
    </QueryClientProvider>,
  );
}

describe("US-95.2 operator Schedules page", () => {
  beforeEach(() => {
    mocks.get.mockReset();
    mocks.post.mockReset();
  });

  it("lists policy versions with timezone, misfire, overlap, max work, enabled, effective instant and last run", async () => {
    mocks.get.mockResolvedValue({ data: { items: [policy()], next_cursor: null } });
    renderPage();
    const row = await screen.findByTestId("schedule-row-job-drain");
    expect(within(row).getByText("Africa/Nairobi")).toBeInTheDocument();
    expect(within(row).getByText(/catch_up_one/)).toBeInTheDocument();
    expect(within(row).getByText("forbid")).toBeInTheDocument();
    expect(within(row).getByText("50")).toBeInTheDocument();
    expect(within(row).getByText("Enabled")).toBeInTheDocument();
    expect(within(row).getByText("completed")).toBeInTheDocument();
    expect(mocks.get).toHaveBeenCalledWith("/platform/job-schedules", { params: { limit: 25 } });
  });

  it("shows the empty state", async () => {
    mocks.get.mockResolvedValue({ data: { items: [], next_cursor: null } });
    renderPage();
    expect(await screen.findByText("No schedules defined")).toBeInTheDocument();
  });

  it("shows the error state", async () => {
    mocks.get.mockRejectedValue(httpError(500));
    renderPage();
    expect(await screen.findByText("Schedules could not be loaded.", {}, { timeout: 10000 })).toBeInTheDocument();
  });

  it("a non-operator (403) sees no schedule data", async () => {
    mocks.get.mockRejectedValue(httpError(403));
    renderPage();
    expect(await screen.findByText("You do not have access to this page.")).toBeInTheDocument();
    expect(screen.queryByTestId("schedule-row-job-drain")).not.toBeInTheDocument();
  });

  it("pages with a keyset cursor at <= 100 per page", async () => {
    mocks.get
      .mockResolvedValueOnce({ data: { items: [policy()], next_cursor: "job-drain" } })
      .mockResolvedValueOnce({ data: { items: [policy({ policy_key: "zz-purge" })], next_cursor: null } });
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Next page" }));
    await screen.findByTestId("schedule-row-zz-purge");
    expect(mocks.get).toHaveBeenLastCalledWith("/platform/job-schedules", { params: { limit: 25, after: "job-drain" } });
  });

  it("New version sends intent_id, base_version, policy fields and reason; then diffs and offers roll back", async () => {
    mocks.get
      .mockResolvedValueOnce({ data: { items: [policy()], next_cursor: null } })
      .mockResolvedValue({ data: { items: [policy({ version: 4, timezone: "Africa/Lagos", reason: "move" })], next_cursor: null } });
    mocks.post.mockResolvedValue({ data: policy({ version: 4, timezone: "Africa/Lagos", reason: "move" }) });
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "New version" }));
    const dialog = await screen.findByRole("dialog");
    const tz = within(dialog).getByLabelText("Timezone (IANA)");
    await userEvent.clear(tz);
    await userEvent.type(tz, "Africa/Lagos");
    await userEvent.type(within(dialog).getByLabelText(/Reason/), "move");
    await userEvent.click(within(dialog).getByRole("button", { name: "Create version" }));

    await waitFor(() => expect(mocks.post).toHaveBeenCalledTimes(1));
    const [url, body, config] = mocks.post.mock.calls[0];
    expect(url).toBe("/platform/job-schedules/job-drain/versions");
    expect(body).toMatchObject({ base_version: 3, timezone: "Africa/Lagos", reason: "move", max_work: 50 });
    expect(body.intent_id).toMatch(/^[0-9a-f-]{36}$/);
    expect(config.headers["Idempotency-Key"]).toBe(body.intent_id);

    await userEvent.click(await screen.findByRole("button", { name: "Compare versions" }));
    expect(await screen.findByTestId("diff-row-timezone")).toHaveTextContent("Africa/Lagos");
    expect(await screen.findByRole("button", { name: "Roll back to version 3" })).toBeInTheDocument();
  });

  it("Roll back to version N creates a new version copying version N's fields plus a reason", async () => {
    mocks.get
      .mockResolvedValueOnce({ data: { items: [policy()], next_cursor: null } })
      .mockResolvedValue({ data: { items: [policy({ version: 4, max_work: 10 })], next_cursor: null } });
    mocks.post.mockResolvedValueOnce({ data: policy({ version: 4, max_work: 10 }) });
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "New version" }));
    let dialog = await screen.findByRole("dialog");
    const maxWork = within(dialog).getByLabelText("Max work");
    await userEvent.clear(maxWork);
    await userEvent.type(maxWork, "10");
    await userEvent.type(within(dialog).getByLabelText(/Reason/), "shrink");
    await userEvent.click(within(dialog).getByRole("button", { name: "Create version" }));
    await waitFor(() => expect(mocks.post).toHaveBeenCalledTimes(1));

    mocks.post.mockResolvedValueOnce({ data: policy({ version: 5 }) });
    await userEvent.click(await screen.findByRole("button", { name: "Roll back to version 3" }));
    dialog = await screen.findByRole("dialog");
    await userEvent.type(within(dialog).getByLabelText(/Reason/), "revert");
    await userEvent.click(within(dialog).getByRole("button", { name: "Create version" }));
    await waitFor(() => expect(mocks.post).toHaveBeenCalledTimes(2));
    const [url, body] = mocks.post.mock.calls[1];
    expect(url).toBe("/platform/job-schedules/job-drain/versions");
    expect(body).toMatchObject({ base_version: 4, max_work: 50, timezone: "Africa/Nairobi", reason: "revert" });
    expect(body.effective_at).toBeUndefined();
  });

  it("Disable asks for confirmation with the exact drain text and sends intent_id, base_version and reason", async () => {
    mocks.get.mockResolvedValue({ data: { items: [policy()], next_cursor: null } });
    mocks.post.mockResolvedValue({ data: policy({ version: 4, enabled: false }) });
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Disable" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("in-flight work will drain; no new runs")).toBeInTheDocument();
    const confirm = within(dialog).getByRole("button", { name: "Disable schedule" });
    expect(confirm).toBeDisabled();
    await userEvent.type(within(dialog).getByLabelText(/Reason/), "term ended");
    await userEvent.click(confirm);
    await waitFor(() => expect(mocks.post).toHaveBeenCalledTimes(1));
    const [url, body] = mocks.post.mock.calls[0];
    expect(url).toBe("/platform/job-schedules/job-drain/disable");
    expect(body).toEqual({ intent_id: expect.any(String), base_version: 3, reason: "term ended" });
  });

  it("a stale base version shows the conflict reload prompt", async () => {
    mocks.get.mockResolvedValue({ data: { items: [policy()], next_cursor: null } });
    mocks.post.mockRejectedValue(httpError(409, "SCHEDULE.POLICY.STALE_VERSION"));
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Disable" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.type(within(dialog).getByLabelText(/Reason/), "stop");
    await userEvent.click(within(dialog).getByRole("button", { name: "Disable schedule" }));
    expect(await screen.findByText(/changed since you loaded it/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Reload" }));
    await waitFor(() => expect(mocks.get.mock.calls.length).toBeGreaterThanOrEqual(2));
  });

  it("diffVersions reports only changed fields", () => {
    const rows = diffVersions(policy(), policy({ version: 4, max_work: 10 }));
    expect(rows).toEqual([{ field: "max_work", from: "50", to: "10" }]);
  });
});
