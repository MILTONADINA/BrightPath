/**
 * US-15.1 / FR-002 audit search screen: date range, operation and principal
 * filters; 25-per-page keyset results showing category, scope, purpose,
 * policy version and outcome only (never payloads); loading, empty, error,
 * denied, offline and partial-results states; backend API only.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const mockGet = vi.fn();
vi.mock("@/lib/api/backendApi", () => ({
  backendApi: { get: (...args: unknown[]) => mockGet(...args) },
}));

let online = true;
vi.mock("@/hooks/useOnlineStatus", () => ({ useOnlineStatus: () => online }));

import DurableAuditSearchPage from "./DurableAuditSearchPage";
import { buildAuditQueryParams, EMPTY_AUDIT_FILTERS, validateAuditFilters } from "./durableAuditApi";

const ORG = "11111111-1111-4111-8111-111111111111";

function fact(overrides: Record<string, unknown> = {}) {
  return {
    audit_event_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    tenant_id: "22222222-2222-4222-8222-222222222222",
    organization_id: ORG,
    sequence: "7",
    fact_class: "DECISION",
    catalogue_operation_id: "attendance.mark",
    intent_id: "intent-secret-1",
    outcome_version: 1,
    principal_type: "USER",
    principal_id: "user-1",
    decision: "ALLOWED",
    reason_category: "POLICY_MATCH",
    purpose: "attendance",
    policy_version: "pv-3",
    target_ref: "student:secret-target",
    corrects_id: null,
    occurred_at: "2026-11-12T08:00:00.000Z",
    ...overrides,
  };
}

function page(data: unknown[], meta: Record<string, unknown> = {}) {
  return {
    data: {
      success: true,
      data: { data, meta: { limit: 25, has_more: false, next_cursor: null, ...meta } },
    },
  };
}

function apiError(code: string) {
  return Object.assign(new Error(code), { response: { data: { error: { code } } } });
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <DurableAuditSearchPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const search = () => fireEvent.click(screen.getByRole("button", { name: "Search" }));

describe("US-15.1 audit search page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    online = true;
  });

  it("does not read audit facts until the user searches", () => {
    renderPage();
    expect(screen.getByText(/choose Search to see audit entries/)).toBeInTheDocument();
    expect(mockGet).not.toHaveBeenCalled();
  });

  it("sends the exact query DTO fields with a 25-per-page limit", async () => {
    mockGet.mockResolvedValue(page([fact()]));
    renderPage();
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "2026-11-01" } });
    fireEvent.change(screen.getByLabelText("To"), { target: { value: "2026-11-12" } });
    fireEvent.change(screen.getByLabelText("Operation"), { target: { value: "attendance.mark" } });
    fireEvent.change(screen.getByLabelText("Principal"), { target: { value: "user-1" } });
    search();
    await screen.findAllByTestId("audit-row");
    expect(mockGet).toHaveBeenCalledWith("/audit/events", {
      params: {
        limit: 25,
        from: "2026-11-01T00:00:00.000Z",
        to: "2026-11-13T00:00:00.000Z",
        catalogue_operation_id: "attendance.mark",
        principal_id: "user-1",
      },
    });
  });

  it("shows category, scope, purpose, policy version and outcome but never payload fields", async () => {
    mockGet.mockResolvedValue(page([fact()]));
    renderPage();
    search();
    await screen.findAllByTestId("audit-row");
    for (const header of ["Category", "Scope", "Purpose", "Policy version", "Outcome"]) {
      expect(screen.getByRole("columnheader", { name: header })).toBeInTheDocument();
    }
    expect(screen.getByText("DECISION")).toBeInTheDocument();
    expect(screen.getByText(`School ${ORG}`)).toBeInTheDocument();
    expect(screen.getByText("attendance")).toBeInTheDocument();
    expect(screen.getByText("pv-3")).toBeInTheDocument();
    expect(screen.getByText("Allowed")).toBeInTheDocument();
    expect(screen.queryByText(/secret-target/)).not.toBeInTheDocument();
    expect(screen.queryByText(/intent-secret-1/)).not.toBeInTheDocument();
  });

  it("labels the outcome with text, not colour alone", async () => {
    mockGet.mockResolvedValue(page([fact({ decision: "DENIED", reason_category: "SCOPE_MISMATCH" })]));
    renderPage();
    search();
    expect(await screen.findByText("Denied")).toBeInTheDocument();
    expect(screen.getByText("SCOPE_MISMATCH")).toBeInTheDocument();
  });

  it("shows the empty state", async () => {
    mockGet.mockResolvedValue(page([]));
    renderPage();
    search();
    expect(await screen.findByText("No matching audit entries")).toBeInTheDocument();
  });

  it("shows a loading state while the request is in flight", async () => {
    mockGet.mockReturnValue(new Promise(() => undefined));
    renderPage();
    search();
    expect(await screen.findByText("Loading audit entries")).toBeInTheDocument();
  });

  it("shows the denied state for AUDIT.CAPABILITY.DENIED", async () => {
    mockGet.mockRejectedValue(apiError("AUDIT.CAPABILITY.DENIED"));
    renderPage();
    search();
    expect(await screen.findByText(/Access denied/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();
  });

  it("shows a retryable error state for other failures", async () => {
    mockGet.mockRejectedValue(apiError("AUDIT.SEARCH.SCOPE_REQUIRED"));
    renderPage();
    search();
    expect(await screen.findByText(/Choose a school/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("shows Online required and makes no request when offline", () => {
    online = false;
    renderPage();
    expect(screen.getByText(/Online required/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Search" })).toBeDisabled();
    expect(mockGet).not.toHaveBeenCalled();
  });

  it("shows partial results only when the response declares a completeness gap", async () => {
    mockGet.mockResolvedValueOnce(page([fact()], { completeness_gap: { reason: null } }));
    renderPage();
    search();
    expect(await screen.findByText(/Partial results/)).toBeInTheDocument();
  });

  it("does not claim partial results when no gap is declared", async () => {
    mockGet.mockResolvedValue(page([fact()]));
    renderPage();
    search();
    await screen.findAllByTestId("audit-row");
    expect(screen.queryByText(/Partial results/)).not.toBeInTheDocument();
  });

  it("pages forward with the keyset cursor and back to the first page", async () => {
    mockGet
      .mockResolvedValueOnce(page([fact()], { has_more: true, next_cursor: "c2" }))
      .mockResolvedValueOnce(page([fact({ audit_event_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb" })]))
      .mockResolvedValue(page([fact()], { has_more: true, next_cursor: "c2" }));
    renderPage();
    search();
    await screen.findAllByTestId("audit-row");
    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    await screen.findByText(/Page 2/);
    expect(mockGet).toHaveBeenLastCalledWith("/audit/events", {
      params: { limit: 25, cursor: "c2" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Previous page" }));
    await screen.findByText(/Page 1/);
  });

  it("moves focus to the results heading after a search", async () => {
    mockGet.mockResolvedValue(page([fact()]));
    renderPage();
    search();
    await waitFor(() => expect(screen.getByRole("heading", { name: "Results" })).toHaveFocus());
  });

  it("keeps 48px touch targets on actions", () => {
    renderPage();
    const button = screen.getByRole("button", { name: "Search" });
    expect(getComputedStyle(button).minHeight).toBe("48px");
  });

  it("rejects an inverted date range and malformed scope ids before any request", () => {
    expect(validateAuditFilters({ ...EMPTY_AUDIT_FILTERS, fromDate: "2026-11-12", toDate: "2026-11-01" }))
      .toMatch(/start date/);
    expect(validateAuditFilters({ ...EMPTY_AUDIT_FILTERS, organizationId: "not-a-uuid" })).toMatch(/UUID/);
    expect(buildAuditQueryParams(EMPTY_AUDIT_FILTERS, null)).toEqual({ limit: 25 });
  });
});
