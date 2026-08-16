import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("@/lib/api/backendApi", () => ({ backendApi: { get: mocks.get } }));

import { fetchBursarStats, fetchOutstandingAccounts } from "@/lib/api/bursar";

describe("W002 bursar-authorized reads", () => {
  beforeEach(() => mocks.get.mockReset());

  it("uses the bursar-authorized financial statistics contract and preserves mapped values", async () => {
    mocks.get.mockResolvedValue({ data: {
      totalInvoiced: 9100,
      totalCollected: 3700,
      totalPending: 5400,
      paidCount: 11,
      pendingCount: 13,
    } });

    const result = await fetchBursarStats("W002-TENANT");

    expect(mocks.get).toHaveBeenCalledWith("/financial/stats");
    expect(result).toEqual(expect.objectContaining({
      totalExpected: 9100,
      totalCollected: 3700,
      outstanding: 5400,
      paidInvoices: 11,
      pendingInvoices: 13,
    }));
  });

  it("combines every non-empty outstanding status from the bursar-authorized invoice contract", async () => {
    for (const status of ["pending", "partial", "overdue"] as const) {
      mocks.get.mockResolvedValueOnce({ data: [{
        id: `W002-${status}`,
        tenant_id: "W002-TENANT",
        student_id: "W002-STUDENT",
        total_amount: "123.45",
        amount_paid: "23.45",
        status,
        created_at: "2030-01-01T00:00:00.000Z",
        updated_at: "2030-01-01T00:00:00.000Z",
      }] });
    }

    const result = await fetchOutstandingAccounts("W002-TENANT", 10);

    expect(result).toHaveLength(3);
    expect(result.map((row) => row.id)).toEqual(["W002-pending", "W002-partial", "W002-overdue"]);
    expect(result[0]).toEqual(expect.objectContaining({ total_amount: 123.45, paid_amount: 23.45 }));
    for (const status of ["pending", "partial", "overdue"]) {
      expect(mocks.get).toHaveBeenCalledWith("/financial/invoices", { params: { status } });
    }
  });

});
