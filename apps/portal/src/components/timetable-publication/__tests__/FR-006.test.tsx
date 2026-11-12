/**
 * FR-006 (BP-BLUEPRINT-0516-001): a changed resource or calendar version returns an
 * explicit conflict and preserves the previous publication; a venue correction is a
 * new immutable version that supersedes the old one, prior versions are retained,
 * and each recipient has an independent delivery state - a notification is not
 * publication proof.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { screen, within } from "@testing-library/react";

const get = vi.fn();
const post = vi.fn();
vi.mock("@/lib/api/backendApi", () => ({ backendApi: { get: (...a: unknown[]) => get(...a), post: (...a: unknown[]) => post(...a) } }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ profile: { id: "u1", tenant_id: "t1" } }) }));

import { DeliveriesTable } from "../DeliveriesTable";
import { VersionsList } from "../VersionsList";
import {
  classifyTimetableFailure,
  timetableFailureCopy,
  toCursorPage,
  toDeliveryItem,
} from "@/hooks/useTimetablePublication";
import { httpError, page, renderWithClient, UUID } from "./publication-test-utils";

describe("FR-006 supersession, retained versions and independent deliveries", () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it("labels deliveries 'notification is not publication proof' and shows each recipient's own state", async () => {
    get.mockResolvedValue(
      page([
        { id: "d1", recipient_id: "aaaaaaaa-0000-4000-8000-000000000001", state: "sent", attempt_count: 1, last_failure_code: null, updated_at: "2026-11-01T06:00:00.000Z" },
        { id: "d2", recipient_id: "bbbbbbbb-0000-4000-8000-000000000002", state: "failed", attempt_count: 3, last_failure_code: "PROVIDER_TIMEOUT", updated_at: "2026-11-01T06:05:00.000Z" },
        { id: "d3", recipient_id: "cccccccc-0000-4000-8000-000000000003", state: "queued", attempt_count: 0, last_failure_code: null, updated_at: "2026-11-01T06:00:00.000Z" },
      ]),
    );
    renderWithClient(<DeliveriesTable versionId={UUID.published} versionNo={8} timezone="Africa/Nairobi" />);

    expect(screen.getByText(/notification is not publication proof/i)).toBeInTheDocument();
    const table = await screen.findByRole("table", { name: "Per-recipient delivery states" });
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(3);
    expect(within(rows[0]).getByText("Sent")).toBeInTheDocument();
    expect(within(rows[1]).getByText("Failed - will retry")).toBeInTheDocument();
    expect(within(rows[2]).getByText("Queued")).toBeInTheDocument();
    // A provider code is never shown raw.
    expect(screen.queryByText("PROVIDER_TIMEOUT")).not.toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(`/timetables/versions/${UUID.published}/deliveries`, { params: { limit: 25 } });
  });

  it("retains superseded and withdrawn versions and names which version a correction replaces", async () => {
    get.mockResolvedValue({
      data: {
        items: [
          { id: UUID.published, version_no: 3, state: "published", published_at: "2026-10-02T06:00:00.000Z", withdrawn_at: null, supersedes: UUID.superseded, base_version: 2 },
          { id: UUID.superseded, version_no: 2, state: "superseded", published_at: "2026-09-01T06:00:00.000Z", withdrawn_at: null, supersedes: null, base_version: 1 },
          { id: UUID.withdrawn, version_no: 1, state: "withdrawn", published_at: "2026-08-01T06:00:00.000Z", withdrawn_at: "2026-08-20T06:00:00.000Z", supersedes: null, base_version: 0 },
        ],
        next_cursor: null,
      },
    });
    renderWithClient(
      <VersionsList periodId={UUID.period} timezone="Africa/Nairobi" selectedVersionId={null}
        onSelectVersion={() => undefined} onOpenExceptions={() => undefined} />,
    );
    const table = await screen.findByRole("table", { name: "Timetable versions" });
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(3);
    expect(within(rows[0]).getByText("Published")).toBeInTheDocument();
    expect(within(rows[0]).getByText("Version 2", { selector: "td" })).toBeInTheDocument();
    expect(within(rows[1]).getByText("Superseded")).toBeInTheDocument();
    expect(within(rows[2]).getByText("Withdrawn")).toBeInTheDocument();
    // Only the current published version can be withdrawn.
    expect(within(rows[1]).queryByRole("button", { name: /Withdraw/ })).not.toBeInTheDocument();
    expect(get).toHaveBeenCalledWith("/timetables/versions", { params: { period_id: UUID.period, limit: 25 } });
  });

  it("a changed resource or calendar version is an explicit conflict that preserves the previous publication", () => {
    for (const code of ["TIMETABLE.VERSION_CONFLICT", "TIMETABLE.RESOURCE_CONFLICT"]) {
      const failure = classifyTimetableFailure(httpError(409, code));
      expect(failure.kind).toBe("refused");
      expect(timetableFailureCopy(failure)).toMatch(/previous publication is preserved/);
    }
  });

  it("reads the keyset page shape without inventing rows or a next cursor", () => {
    const parsed = toCursorPage(
      { data: [{ id: "d1", recipient_id: "r1", state: "acknowledged" }, { bogus: true }], meta: { hasMore: false, nextCursor: null } },
      toDeliveryItem,
    );
    expect(parsed.items).toHaveLength(1);
    expect(parsed.hasMore).toBe(false);
    expect(parsed.nextCursor).toBeNull();
  });
});
