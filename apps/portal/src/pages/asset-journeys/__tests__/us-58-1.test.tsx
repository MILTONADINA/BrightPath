/**
 * US-58.1 — Acquire assets and stock through separate stages (BP-BLUEPRINT-0757-AC-001,
 * BP-BLUEPRINT-0761-AC-001). Portal behaviour:
 * - the board keeps every stage as its own column with a count and never shows a paid badge;
 * - the receipt dialog shows ordered/received/refused/excess with units and references,
 *   warns on a duplicate delivery, and reuses one intent id for a retry;
 * - advisories are read-only and say no order was placed;
 * - a disabled operation is recognised by `code`, never by HTTP status.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("@/lib/api/backendApi", () => ({ backendApi: api }));
const fetchRequisitions = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/procurement", () => ({ fetchRequisitions }));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ profile: { tenant_id: "t-1" }, getCurrentOrganizationId: () => "org-1" }),
}));

import AcquisitionBoard from "../AcquisitionBoard";
import ReceiptDialog from "../ReceiptDialog";
import AdvisoriesPanel, { ADVISORY_NOTICE } from "../AdvisoriesPanel";
import { clampAsjLimit, fetchAsjAdvisories, isAsjDisabled } from "@/lib/api/asset-journeys";

const ORG = "11111111-1111-4111-8111-111111111111";
const COMMITMENT = {
  id: "22222222-2222-4222-8222-222222222222",
  requisition_id: "r-1",
  line_ref: "L1",
  order_ref: "PO-77",
  quantity: "20",
  unit: "pcs",
  amount: "1500.00",
  currency: "KES",
};

function wrap(ui: ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

const disabledError = () => ({
  response: { status: 404, data: { success: false, error: { code: "RELEASE.OPERATION.DISABLED" } } },
});

beforeEach(() => {
  api.get.mockReset();
  api.post.mockReset();
  fetchRequisitions.mockReset();
});

describe("US-58.1 acquisition board", () => {
  it("shows every stage as a separate column with a count and never a paid badge", async () => {
    fetchRequisitions.mockResolvedValue({
      data: [
        { id: "r-1", organization_id: ORG, title: "Desks", status: "pending", estimated_cost: "900.00", currency: "KES", priority: "normal", tenant_id: "t-1", created_at: "" },
        { id: "r-2", organization_id: ORG, title: "Chairs", status: "approved", estimated_cost: "50.00", currency: "USD", priority: "normal", tenant_id: "t-1", created_at: "" },
        { id: "r-3", organization_id: ORG, title: "Old order", status: "completed", estimated_cost: "10.00", currency: "KES", priority: "normal", tenant_id: "t-1", created_at: "" },
      ],
      meta: { total: 3, limit: 100, hasMore: false, nextCursor: null },
    });
    wrap(<AcquisitionBoard organizationId={ORG} online />);
    const stages = await screen.findByRole("list", { name: "Acquisition stages" });
    for (const label of ["Request", "Approval", "Commitment", "Receipt", "Identity", "Available custody", "Assignment"]) {
      expect(within(stages).getByRole("heading", { name: label })).toBeInTheDocument();
    }
    expect(screen.getByLabelText("Request: 1 items")).toBeInTheDocument();
    expect(screen.getByLabelText("Approval: 1 items")).toBeInTheDocument();
    expect(screen.getByLabelText("Identity: count not available")).toBeInTheDocument();
    // Each estimate keeps its own currency; nothing is summed across currencies.
    expect(screen.getByText("Estimate KES 900.00")).toBeInTheDocument();
    expect(screen.getByText("Estimate USD 50.00")).toBeInTheDocument();
    expect(screen.queryByText(/^paid$/i)).toBeNull();
    expect(screen.queryByText(/payment (settled|complete)/i)).toBeNull();
  });

  it("shows the denied state when the server answers the disabled-operation code", async () => {
    fetchRequisitions.mockRejectedValue(disabledError());
    wrap(<AcquisitionBoard organizationId={ORG} online />);
    expect(await screen.findByText("Acquisitions are not enabled for your school.")).toBeInTheDocument();
  });

  it("shows an error with retry for any other failure, even with the same HTTP status", async () => {
    fetchRequisitions.mockRejectedValueOnce({ response: { status: 404, data: { error: { code: "RESOURCE.NOT_FOUND" } } } });
    wrap(<AcquisitionBoard organizationId={ORG} online />);
    const retry = await screen.findByRole("button", { name: "Retry" });
    fetchRequisitions.mockResolvedValue({ data: [], meta: { total: 0, limit: 100, hasMore: false, nextCursor: null } });
    await userEvent.click(retry);
    expect(await screen.findByText(/No acquisitions yet/)).toBeInTheDocument();
  });
});

describe("US-58.1 receipt dialog", () => {
  async function fill() {
    await userEvent.type(screen.getByLabelText(/Delivery note reference/), "DN-1");
    await userEvent.type(screen.getByLabelText(/Delivered quantity/), "10");
  }

  it("records exact accepted and refused excess lines with units and references", async () => {
    api.post.mockResolvedValue({
      data: {
        receipt: { id: "rc-1", commitment_id: COMMITMENT.id, delivery_ref: "DN-1", order_ref: "PO-77", received_at: "2026-11-01T08:00:00.000Z" },
        lines: [
          { kind: "ACCEPTED", quantity: "8", reason: null },
          { kind: "REFUSED", quantity: "2", reason: "EXCESS_OVER_COMMITMENT" },
        ],
        replayed: false,
      },
    });
    wrap(<ReceiptDialog open onClose={vi.fn()} organizationId={ORG} online commitment={COMMITMENT} />);
    await fill();
    await userEvent.click(screen.getByRole("button", { name: "Record delivery" }));
    const table = await screen.findByRole("table", { name: "Delivery quantities" });
    expect(within(table).getByText("PO-77")).toBeInTheDocument();
    expect(within(table).getByText("DN-1")).toBeInTheDocument();
    expect(within(table).getByText("20 pcs")).toBeInTheDocument();
    expect(within(table).getByText("8 pcs")).toBeInTheDocument();
    expect(within(table).getByText("2 pcs (EXCESS_OVER_COMMITMENT)")).toBeInTheDocument();
    expect(screen.getByText(/does not mark anything as paid/)).toBeInTheDocument();

    const [path, body, config] = api.post.mock.calls[0];
    expect(path).toBe("/assets/receipts");
    expect(body).toMatchObject({ organizationId: ORG, commitmentId: COMMITMENT.id, deliveryRef: "DN-1", deliveredQuantity: "10", unit: "pcs" });
    expect(config.headers["Idempotency-Key"]).toBe(body.intent_id);
  });

  it("warns that a duplicate delivery note changed nothing", async () => {
    api.post.mockResolvedValue({
      data: {
        receipt: { id: "rc-1", commitment_id: COMMITMENT.id, delivery_ref: "DN-1", order_ref: "PO-77", received_at: "2026-11-01T08:00:00.000Z" },
        lines: [{ line_kind: "ACCEPTED", quantity: "12", unit: "pcs", reason: null }],
        replayed: true,
      },
    });
    wrap(<ReceiptDialog open onClose={vi.fn()} organizationId={ORG} online commitment={COMMITMENT} />);
    await fill();
    await userEvent.click(screen.getByRole("button", { name: "Record delivery" }));
    expect(await screen.findByText(/This delivery was already recorded on .+\. Nothing changed\./)).toBeInTheDocument();
  });

  it("reuses the same intent id when a lost response is retried", async () => {
    api.post.mockRejectedValueOnce(new Error("Network Error"));
    api.post.mockResolvedValueOnce({ data: { receipt: null, lines: [], replayed: true } });
    wrap(<ReceiptDialog open onClose={vi.fn()} organizationId={ORG} online commitment={COMMITMENT} />);
    await fill();
    await userEvent.click(screen.getByRole("button", { name: "Record delivery" }));
    await userEvent.click(await screen.findByRole("button", { name: "Retry" }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    expect(api.post.mock.calls[0][1].intent_id).toBe(api.post.mock.calls[1][1].intent_id);
    expect(api.post.mock.calls[1][2].headers["Idempotency-Key"]).toBe(api.post.mock.calls[0][1].intent_id);
  });

  it("shows the receipt conflict in plain language and disables recording offline", async () => {
    api.post.mockRejectedValue({ response: { status: 409, data: { error: { code: "ASSET.RECEIPT.CONFLICT" } } } });
    const { unmount } = wrap(<ReceiptDialog open onClose={vi.fn()} organizationId={ORG} online commitment={COMMITMENT} />);
    await fill();
    await userEvent.click(screen.getByRole("button", { name: "Record delivery" }));
    const alerts = await screen.findAllByRole("alert");
    expect(alerts.some((el) => /already received with different quantities/i.test(el.textContent ?? ""))).toBe(true);
    unmount();
    wrap(<ReceiptDialog open onClose={vi.fn()} organizationId={ORG} online={false} commitment={COMMITMENT} />);
    await fill();
    expect(screen.getByRole("button", { name: "Record delivery" })).toBeDisabled();
  });
});

describe("US-58.1 stock advisories", () => {
  it("lists advisories read-only and says no order was placed", async () => {
    api.get.mockResolvedValue({
      data: {
        data: [{ id: "a-1", item_id: "chalk", threshold: "10", observed: "4", unit: "box", source_version: "v1", created_at: "2026-11-01T08:00:00.000Z" }],
        meta: { limit: 25, hasMore: false, nextCursor: null },
      },
    });
    wrap(<AdvisoriesPanel organizationId={ORG} />);
    expect(await screen.findByText(ADVISORY_NOTICE)).toBeInTheDocument();
    expect(screen.getByText("4 box")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /order|purchase|buy/i })).toBeNull();
    expect(api.post).not.toHaveBeenCalled();
  });

  it("shows the denied state for the disabled-operation code", async () => {
    api.get.mockRejectedValue(disabledError());
    wrap(<AdvisoriesPanel organizationId={ORG} />);
    expect(await screen.findByText("Stock advisories are not enabled for your school.")).toBeInTheDocument();
  });

  it("bounds every list request to at most 100 rows and passes the keyset cursor", async () => {
    api.get.mockResolvedValue({ data: { data: [], meta: { limit: 100, hasMore: false, nextCursor: null } } });
    await fetchAsjAdvisories({ organizationId: ORG, limit: 5000, cursor: "c-1" });
    expect(api.get).toHaveBeenCalledWith("/assets/stores/advisories", {
      params: { organizationId: ORG, limit: 100, cursor: "c-1" },
    });
    expect(clampAsjLimit(0)).toBe(25);
    expect(isAsjDisabled({ response: { status: 503, data: { code: "RELEASE_AUTHORITY_UNAVAILABLE" } } })).toBe(true);
    expect(isAsjDisabled({ response: { status: 404, data: { error: { code: "RESOURCE.NOT_FOUND" } } } })).toBe(false);
  });
});
