/**
 * US-89.3 (BP-BLUEPRINT-0516-AC-001), portal surface: a concurrent publisher's
 * TIMETABLE.RESOURCE_CONFLICT is shown as a conflict with the publication
 * preserved; a venue correction supersedes with a new immutable version while the
 * prior version is retained and each recipient keeps an independent delivery
 * state; utilization with stale sources is not labelled complete.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const get = vi.fn();
vi.mock("@/lib/api/backendApi", () => ({ backendApi: { get: (...a: unknown[]) => get(...a), post: vi.fn() } }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ profile: { id: "u1", tenant_id: "t1" } }) }));

import { DeliveriesTable } from "../DeliveriesTable";
import { UtilizationReport } from "../UtilizationReport";
import { VersionsList } from "../VersionsList";
import { FailureAlert } from "../FailureAlert";
import { classifyTimetableFailure } from "@/hooks/useTimetablePublication";
import { httpError, page, renderWithClient, UUID } from "./publication-test-utils";

describe("US-89.3 atomic reservation outcomes and supersession", () => {
  beforeEach(() => get.mockReset());

  it("shows a resource conflict as a refusal that preserves the publication", () => {
    const failure = classifyTimetableFailure(
      httpError(409, "TIMETABLE.RESOURCE_CONFLICT", { resource_kind: "room", resource_id: "r1" }),
    );
    renderWithClient(<FailureAlert failure={failure} />);
    expect(screen.getByRole("alert")).toHaveTextContent(/already reserved for an overlapping time/);
    expect(screen.getByRole("alert")).toHaveTextContent(/previous publication is preserved/);
    expect(screen.queryByRole("button", { name: /Retry the same request/ })).not.toBeInTheDocument();
  });

  it("a venue correction lists the new version as published and keeps the old one as superseded, with deliveries per version", async () => {
    const onSelect = vi.fn();
    get.mockImplementation(async (url: string) => url !== "/timetables/versions" ? { data: null } : {
      data: {
        items: [
          { id: UUID.published, version_no: 2, state: "published", published_at: "2026-10-02T06:00:00.000Z", withdrawn_at: null, supersedes: UUID.superseded, base_version: 1, pointer_version: 5 },
          { id: UUID.superseded, version_no: 1, state: "superseded", published_at: "2026-09-01T06:00:00.000Z", withdrawn_at: null, supersedes: null, base_version: 0 },
        ],
      },
    });
    renderWithClient(
      <VersionsList periodId={UUID.period} timezone="Africa/Nairobi" selectedVersionId={null}
        onSelectVersion={onSelect} onOpenExceptions={() => undefined} />,
    );
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Show deliveries for Version 1" }));
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: UUID.superseded, state: "superseded" }));
  });

  it("a failed delivery for one recipient leaves the others' states untouched", async () => {
    get.mockResolvedValue(
      page([
        { id: "d1", recipient_id: "r-1", state: "acknowledged", attempt_count: 1, last_failure_code: null, updated_at: "2026-11-02T06:00:00.000Z" },
        { id: "d2", recipient_id: "r-2", state: "failed", attempt_count: 2, last_failure_code: "X", updated_at: "2026-11-02T06:00:00.000Z" },
      ]),
    );
    renderWithClient(<DeliveriesTable versionId={UUID.published} versionNo={2} timezone="Africa/Nairobi" />);
    const table = await screen.findByRole("table", { name: "Per-recipient delivery states" });
    const [, first, second] = within(table).getAllByRole("row");
    expect(within(first).getByText("Acknowledged")).toBeInTheDocument();
    expect(within(second).getByText("Failed - will retry")).toBeInTheDocument();
    expect(screen.getByText(/a failed delivery does not undo a\s+publication/)).toBeInTheDocument();
  });

  it("utilization with an omitted source is not labelled complete", async () => {
    get.mockResolvedValue({
      data: {
        scope: { organization_id: "o", period_id: UUID.period },
        interval: { from: "2026-09-07", to: "2026-09-13", timezone: "Africa/Lagos" },
        source_versions: { published_version_id: null, published_version_no: null, published_policy_version_id: null, current_policy_version_id: "p1", pointer_version: null },
        completeness: { complete: false, reasons: ["no_published_version"] },
        totals: [],
      },
    });
    renderWithClient(<UtilizationReport periodId={UUID.period} defaultFrom="2026-09-07" defaultTo="2026-09-13" />);
    expect(await screen.findByText("Incomplete - not a complete report")).toBeInTheDocument();
    expect(screen.getByText("No timetable is published for this period.")).toBeInTheDocument();
    expect(screen.getByText("None published")).toBeInTheDocument();
  });
});
