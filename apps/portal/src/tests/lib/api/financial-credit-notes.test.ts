import { beforeEach, describe, expect, it, vi } from "vitest";

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));

vi.mock("@/lib/api/backend-api-client", () => ({
  backendApi: { get, post },
}));

import { applyCreditNote, fetchCreditNotes } from "@/lib/api/financial/credit-notes";

describe("financial credit-note client", () => {
  beforeEach(() => vi.clearAllMocks());

  it("lists active credit through the guarded student query", async () => {
    const studentId = "00000000-0000-4000-8000-000000000002";
    const rows = [{
      id: "00000000-0000-4000-8000-000000000001",
      student_id: "00000000-0000-4000-8000-000000000002",
      refund_id: null,
      amount: "40.00",
      remaining_balance: "25.00",
      currency: "KES",
      reason: null,
      status: "active",
      expires_at: null,
      created_at: "2026-08-25T00:00:00.000Z",
    }];
    const meta = {
      total: 1,
      limit: 25,
      hasMore: false,
      nextCursor: null,
      generation: "a".repeat(32),
    };
    get.mockResolvedValue({ data: rows, meta });
    await expect(fetchCreditNotes(studentId)).resolves.toEqual({ data: rows, meta });
    expect(get).toHaveBeenCalledWith("/finance/credit-notes", {
      params: { studentId, limit: 25 },
    });
  });

  it("forwards the opaque continuation and rejects a missing authoritative generation", async () => {
    get.mockResolvedValue({
      data: [],
      meta: { total: 0, limit: 25, hasMore: false, nextCursor: null },
    });
    await expect(
      fetchCreditNotes("student-1", { limit: 25, after: "cursor-2" }),
    ).rejects.toThrow(/authoritative page contract/);
    expect(get).toHaveBeenCalledWith("/finance/credit-notes", {
      params: { studentId: "student-1", limit: 25, after: "cursor-2" },
    });
  });

  it("rejects numeric money even when the rest of the page metadata looks valid", async () => {
    get.mockResolvedValue({
      data: [{
        id: "credit-1",
        student_id: "student-1",
        refund_id: null,
        amount: 40,
        remaining_balance: "25.00",
        currency: "KES",
        reason: null,
        status: "active",
        expires_at: null,
        created_at: "2026-08-25T00:00:00.000Z",
      }],
      meta: {
        total: 1,
        limit: 25,
        hasMore: false,
        nextCursor: null,
        generation: "b".repeat(32),
      },
    });
    await expect(fetchCreditNotes("student-1")).rejects.toThrow(
      /authoritative page contract/,
    );
  });

  it.each([
    ["credit-note identity", { id: "credit-1" }],
    ["student query identity", {
      student_id: "00000000-0000-4000-8000-000000000003",
    }],
    ["remaining balance", { remaining_balance: "40.01" }],
    ["refund identity", { refund_id: "refund-1" }],
    ["reason shape", { reason: 5 }],
    ["expiry date", { expires_at: "2026-02-30" }],
    ["creation timestamp", { created_at: "today" }],
  ])("rejects malformed successful credit-note %s", async (_label, override) => {
    const studentId = "00000000-0000-4000-8000-000000000002";
    get.mockResolvedValue({
      data: [{
        id: "00000000-0000-4000-8000-000000000001",
        student_id: studentId,
        refund_id: null,
        amount: "40.00",
        remaining_balance: "25.00",
        currency: "KES",
        reason: null,
        status: "active",
        expires_at: null,
        created_at: "2026-08-25T00:00:00.000Z",
        ...override,
      }],
      meta: {
        total: 1,
        limit: 25,
        hasMore: false,
        nextCursor: null,
        generation: "c".repeat(32),
      },
    });

    await expect(fetchCreditNotes(studentId)).rejects.toThrow(
      /authoritative page contract/,
    );
  });

  it("rejects duplicate identities within a terminal first credit-note page", async () => {
    const studentId = "00000000-0000-4000-8000-000000000002";
    const row = {
      id: "00000000-0000-4000-8000-000000000001",
      student_id: studentId,
      refund_id: null,
      amount: "40.00",
      remaining_balance: "25.00",
      currency: "KES",
      reason: null,
      status: "active",
      expires_at: null,
      created_at: "2026-08-25T00:00:00.000Z",
    };
    get.mockResolvedValue({
      data: [row, row],
      meta: { total: 2, limit: 25, hasMore: false, nextCursor: null, generation: "d".repeat(32) },
    });

    await expect(fetchCreditNotes(studentId)).rejects.toThrow(
      /authoritative page contract/,
    );
  });

  it.each(['refund_id', 'reason', 'expires_at'] as const)(
    'rejects a successful credit-note row missing required nullable %s',
    async (field) => {
      const studentId = '00000000-0000-4000-8000-000000000002';
      const row: Record<string, unknown> = {
        id: '00000000-0000-4000-8000-000000000001',
        student_id: studentId,
        refund_id: null,
        amount: '40.00',
        remaining_balance: '25.00',
        currency: 'KES',
        reason: null,
        status: 'active',
        expires_at: null,
        created_at: '2026-08-25T00:00:00.000Z',
      };
      delete row[field];
      get.mockResolvedValue({
        data: [row],
        meta: {
          total: 1,
          limit: 25,
          hasMore: false,
          nextCursor: null,
          generation: 'e'.repeat(32),
        },
      });

      await expect(fetchCreditNotes(studentId)).rejects.toThrow(
        /authoritative page contract/,
      );
    },
  );

  it("posts exact money and the durable client request UUID", async () => {
    post.mockResolvedValue({ data: {
      success: true,
      applicationId: "00000000-0000-4000-8000-000000000004",
      newBalance: "0.00",
      currency: "KES",
      creditNoteStatus: "used",
      replayed: false,
    } });
    await applyCreditNote({
      creditNoteId: "credit-1",
      invoiceId: "invoice-1",
      amount: "25.00",
      clientRequestId: "00000000-0000-4000-8000-000000000001",
    });
    expect(post).toHaveBeenCalledWith("/finance/credit-notes/credit-1/apply", {
      invoiceId: "invoice-1",
      amount: "25.00",
      clientRequestId: "00000000-0000-4000-8000-000000000001",
    });
  });

  it.each([
    ["missing fields", { success: true }],
    ["application identity", { success: true, applicationId: "app-1", newBalance: "0.00", currency: "KES", creditNoteStatus: "used", replayed: false }],
    ["numeric balance", { success: true, applicationId: "00000000-0000-4000-8000-000000000004", newBalance: 0, currency: "KES", creditNoteStatus: "used", replayed: false }],
    ["negative balance", { success: true, applicationId: "00000000-0000-4000-8000-000000000004", newBalance: "-1.00", currency: "KES", creditNoteStatus: "used", replayed: false }],
    ["currency", { success: true, applicationId: "00000000-0000-4000-8000-000000000004", newBalance: "0.00", currency: "ZZZ", creditNoteStatus: "used", replayed: false }],
    ["status", { success: true, applicationId: "00000000-0000-4000-8000-000000000004", newBalance: "0.00", currency: "KES", creditNoteStatus: "expired", replayed: false }],
    ["replay flag", { success: true, applicationId: "00000000-0000-4000-8000-000000000004", newBalance: "0.00", currency: "KES", creditNoteStatus: "used", replayed: "false" }],
  ])("rejects a malformed successful credit-note application (%s)", async (_label, response) => {
    post.mockResolvedValue({ data: response });

    await expect(applyCreditNote({
      creditNoteId: "00000000-0000-4000-8000-000000000001",
      invoiceId: "00000000-0000-4000-8000-000000000002",
      amount: "25.00",
      clientRequestId: "00000000-0000-4000-8000-000000000003",
    })).rejects.toThrow("Invalid credit-note application response");
  });
});
