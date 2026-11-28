/**
 * FR-007 (BP-BLUEPRINT-0516-001): utilization states scope, interval, source
 * versions and completeness; a report with omitted or stale source versions is
 * never labelled complete. The portal labels a report complete only when the
 * server's flag is strictly true.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";

const get = vi.fn();
vi.mock("@/lib/api/backendApi", () => ({ backendApi: { get: (...a: unknown[]) => get(...a), post: vi.fn() } }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ profile: { id: "u1", tenant_id: "t1" } }) }));

import { CompletenessBanner, UtilizationReport } from "../UtilizationReport";
import { isReportComplete } from "../UtilizationReport.helpers";
import type { UtilizationReport as Report } from "@/hooks/useTimetablePublication";
import { renderWithClient, UUID } from "./publication-test-utils";

function report(complete: unknown, reasons: string[]): Report {
  return {
    scope: { organization_id: "org1", period_id: UUID.period },
    interval: { from: "2026-09-07", to: "2026-09-30", timezone: "Africa/Nairobi" },
    source_versions: {
      published_version_id: UUID.published,
      published_version_no: 4,
      published_policy_version_id: "p1",
      current_policy_version_id: "p2",
      pointer_version: 7,
    },
    completeness: { complete: complete as boolean, reasons },
    totals: [{ resource_kind: "room", resources: 12, reserved_minutes: 5400 }],
  };
}

describe("FR-007 utilization completeness is never overstated", () => {
  beforeEach(() => get.mockReset());

  it("shows scope, interval, source versions and an incomplete banner when the server flag is false", async () => {
    get.mockResolvedValue({ data: report(false, ["stale_policy_source"]) });
    renderWithClient(<UtilizationReport periodId={UUID.period} defaultFrom="2026-09-07" defaultTo="2026-09-30" />);

    expect(await screen.findByText("Incomplete - not a complete report")).toBeInTheDocument();
    expect(screen.queryByText("Complete")).not.toBeInTheDocument();
    expect(screen.getByText(/policy changed after the timetable was published/)).toBeInTheDocument();
    expect(screen.getByText("Scope")).toBeInTheDocument();
    expect(screen.getByText("2026-09-07 to 2026-09-30 (Africa/Nairobi)")).toBeInTheDocument();
    expect(screen.getByText("Version 4")).toBeInTheDocument();
    expect(screen.getByText(/Changed since publication/)).toBeInTheDocument();
    expect(screen.getByText("7")).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith("/timetables/utilization", {
      params: { period_id: UUID.period, from: "2026-09-07", to: "2026-09-30" },
    });
  });

  it("never labels complete when the flag is false even with no reasons listed", () => {
    render(<CompletenessBanner report={report(false, [])} />);
    expect(screen.getByText("Incomplete - not a complete report")).toBeInTheDocument();
    expect(screen.queryByText("Complete")).not.toBeInTheDocument();
  });

  it("treats a missing or non-boolean flag as incomplete", () => {
    expect(isReportComplete(report(undefined, []))).toBe(false);
    expect(isReportComplete(report("true", []))).toBe(false);
    expect(isReportComplete(report(1, []))).toBe(false);
    expect(isReportComplete(null)).toBe(false);
    expect(isReportComplete(report(true, []))).toBe(true);
  });

  it("labels complete only when the server says complete", () => {
    render(<CompletenessBanner report={report(true, [])} />);
    expect(screen.getByText("Complete")).toBeInTheDocument();
  });

  it("does not request a report for a reversed interval", () => {
    renderWithClient(<UtilizationReport periodId={UUID.period} defaultFrom="2026-09-30" defaultTo="2026-09-07" />);
    expect(screen.getByText(/end date must not be before the start date/)).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });
});
