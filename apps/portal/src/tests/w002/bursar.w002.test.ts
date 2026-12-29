import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("@/lib/api/backendApi", () => ({ backendApi: { get: mocks.get } }));
vi.mock("@/lib/api/backend-api-client", () => ({ backendApi: { get: mocks.get } }));

import { fetchBursarStats, fetchOutstandingAccounts } from "@/lib/api/bursar";

const generation = "0123456789abcdef0123456789abcdef";
const tenantId = "11111111-1111-4111-8111-111111111111";
const studentId = "22222222-2222-4222-8222-222222222222";
const invoiceIds = {
  pending: "55555555-5555-4555-8555-555555555555",
  partial: "66666666-6666-4666-8666-666666666666",
  overdue: "77777777-7777-4777-8777-777777777777",
} as const;

function invoiceRow(status: keyof typeof invoiceIds) {
  return {
    id: invoiceIds[status],
    tenant_id: tenantId,
    invoice_number: `W002-${status}`,
    student_id: studentId,
    academic_year_id: "33333333-3333-4333-8333-333333333333",
    term_id: null,
    issue_date: "2030-01-01T00:00:00.000Z",
    due_date: "2030-02-01T00:00:00.000Z",
    subtotal: "123.45",
    discount_amount: "0.00",
    total_amount: "123.45",
    amount_paid: "23.45",
    balance: "100.00",
    currency: "KES",
    status,
    notes: null,
    created_by: "44444444-4444-4444-8444-444444444444",
    created_at: "2030-01-01T00:00:00.000Z",
    updated_at: "2030-01-01T00:00:00.000Z",
    organization_id: null,
    issued_date: null,
    deleted_at: null,
    students: {
      id: studentId,
      first_name: "W002",
      last_name: "Student",
      admission_number: "W002-STUDENT",
    },
    terms: null,
    academic_years: {
      id: "33333333-3333-4333-8333-333333333333",
      name: "2030",
    },
    invoiceItems: [],
  };
}

describe("W002 bursar-authorized reads", () => {
  beforeEach(() => mocks.get.mockReset());

  it("uses the bursar-authorized financial statistics contract and preserves mapped values", async () => {
    mocks.get.mockResolvedValue({ data: {
      currency: "KES",
      totalInvoiced: "9100.00",
      totalCollected: "3700.00",
      totalPending: "5400.00",
      totalInvoices: 24,
      paidCount: 11,
      pendingCount: 13,
      overdueCount: 0,
    } });

    const result = await fetchBursarStats("W002-TENANT");

    expect(mocks.get).toHaveBeenCalledWith("/financial/stats");
    expect(result).toEqual(expect.objectContaining({
      totalExpected: "9100.00",
      totalCollected: "3700.00",
      outstanding: "5400.00",
      paidInvoices: 11,
      pendingInvoices: 13,
    }));
  });

  it("combines every non-empty outstanding status from the bursar-authorized invoice contract", async () => {
    mocks.get.mockResolvedValueOnce({
      data: {
        data: (["pending", "partial", "overdue"] as const).map(invoiceRow),
        meta: {
          total: 3,
          limit: 100,
          has_more: false,
          next_cursor: null,
          generation,
        },
      },
    });

    const result = await fetchOutstandingAccounts("W002-TENANT", 10);

    expect(result).toHaveLength(3);
    expect(result.map((row) => row.id)).toEqual([
      invoiceIds.overdue,
      invoiceIds.partial,
      invoiceIds.pending,
    ]);
    expect(result[0]).toEqual(expect.objectContaining({ total_amount: "123.45", paid_amount: "23.45" }));
    expect(mocks.get).toHaveBeenCalledTimes(1);
    expect(mocks.get).toHaveBeenCalledWith("/finance/invoices", {
      params: { status: "pending,partial,overdue", limit: 100 },
    });
  });

});
