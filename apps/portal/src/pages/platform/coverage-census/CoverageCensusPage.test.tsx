import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const getMock = vi.fn();
vi.mock("@/lib/api/backendApi", () => ({
  backendApi: { get: (...args: unknown[]) => getMock(...args) },
}));

import CoverageCensusPage from "./CoverageCensusPage";
import { classifyCoverageCensusError } from "./coverage-census-api";

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <CoverageCensusPage />
    </QueryClientProvider>,
  );
}

function httpError(status: number, code?: string) {
  return Object.assign(new Error(`HTTP ${status}`), {
    response: { status, data: code ? { success: false, data: null, error: { code, message: "x" } } : {} },
  });
}

const CENSUS = {
  gate: "OPEN" as const,
  counts: {
    unmapped_required_outcome: 12,
    missing_country_institution_evidence: 340,
    required_cells: 400,
    evidenced_cells: 60,
  },
  openReasons: ["unmapped_required_outcome:BP-TERTIARY", "missing_country_institution_evidence:BP-TERTIARY"],
  page: { next: "2" },
  evaluatedAt: "2026-11-12T00:00:00.000Z",
  registerDigest: "5d5cc38b",
};

describe("CoverageCensusPage (feature 61 FR-007)", () => {
  beforeEach(() => {
    getMock.mockReset();
  });

  it("FR-007: shows a loading skeleton while the census is read", () => {
    getMock.mockReturnValue(new Promise(() => undefined));
    renderPage();
    expect(screen.getByTestId("coverage-census-loading")).toBeInTheDocument();
  });

  it("FR-007: requests only paging inputs (no profile, tenant or country)", async () => {
    getMock.mockResolvedValue({ data: CENSUS });
    renderPage();
    await screen.findByTestId("coverage-census-table");
    expect(getMock).toHaveBeenCalledWith("/platform/coverage/census", { params: { limit: 25 } });
  });

  it("FR-007: shows the empty state 'No census loaded'", async () => {
    getMock.mockResolvedValue({
      data: { ...CENSUS, counts: { ...CENSUS.counts, required_cells: 0 }, openReasons: [], page: { next: null } },
    });
    renderPage();
    expect(await screen.findByText("No census loaded")).toBeInTheDocument();
  });

  it("FR-007: shows an error alert for a non-denial failure", async () => {
    getMock.mockRejectedValue(httpError(500, "INTERNAL_SERVER_ERROR"));
    renderPage();
    const alert = await screen.findByTestId("coverage-census-error");
    expect(alert).toHaveAttribute("role", "alert");
    expect(screen.queryByTestId("coverage-gate-text")).not.toBeInTheDocument();
  });

  it("FR-007: shows the denied state on 401/403 carrying an auth denial code", async () => {
    getMock.mockRejectedValue(httpError(403, "AUTH.ROLE.INSUFFICIENT"));
    renderPage();
    expect(await screen.findByTestId("coverage-census-denied")).toBeInTheDocument();
  });

  it("FR-007: a 403 without a denial code is an error, not the denied state (code, not status alone)", () => {
    expect(classifyCoverageCensusError(httpError(403, "MFA_REQUIRED"))).toBe("error");
    expect(classifyCoverageCensusError(httpError(403))).toBe("error");
    expect(classifyCoverageCensusError(httpError(401, "AUTH.TOKEN.EXPIRED"))).toBe("denied");
    expect(classifyCoverageCensusError(httpError(401, "UNAUTHORIZED"))).toBe("denied");
    expect(classifyCoverageCensusError(httpError(404, "AUTH.ROLE.INSUFFICIENT"))).toBe("error");
  });

  it("FR-007: renders the gate as text and the counts and open reasons in accessible tables", async () => {
    getMock.mockResolvedValue({ data: CENSUS });
    renderPage();
    await screen.findByTestId("coverage-census-table");
    expect(screen.getByTestId("coverage-gate-text")).toHaveTextContent("OPEN");
    const counts = screen.getByRole("table", { name: "Census counts" });
    expect(within(counts).getByRole("rowheader", { name: /Required census cells/ })).toBeInTheDocument();
    expect(within(counts).getByText("400")).toBeInTheDocument();
    const reasons = screen.getByRole("table", { name: "Open reasons" });
    expect(within(reasons).getByText("unmapped_required_outcome:BP-TERTIARY")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next page" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Previous page" })).toBeDisabled();
  });

  it("FR-007: follows the server cursor for the next page", async () => {
    getMock.mockResolvedValue({ data: CENSUS });
    renderPage();
    (await screen.findByRole("button", { name: "Next page" })).click();
    await waitFor(() =>
      expect(getMock).toHaveBeenCalledWith("/platform/coverage/census", { params: { limit: 25, cursor: "2" } }),
    );
  });
});
