import {
  assert,
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  fetchReminderInvoice,
  type InvoiceQueryClient,
  REMINDER_INVOICE_SELECT,
} from "./reminder-dispatch.ts";

const TENANT = "10000000-0000-4000-8000-000000000001";
const ORG = "20000000-0000-4000-8000-000000000001";
const STUDENT = "30000000-0000-4000-8000-000000000001";
const INVOICE = "40000000-0000-4000-8000-000000000001";

const liveInvoice = {
  id: INVOICE,
  tenant_id: TENANT,
  organization_id: ORG,
  student_id: STUDENT,
  total_amount: "1500.00",
  amount_paid: "0.00",
  status: "pending",
  currency: "NGN",
  due_date: "2026-09-30",
  student: {
    organization_id: ORG,
    first_name: "Ada",
    last_name: "Okafor",
    profile: { email: null, phone: "+234700000001" },
  },
};

Deno.test("soft-delete: runtime uses the authoritative live-invoice RPC", async () => {
  const calls: Array<{ name: string; args: Record<string, unknown> }> = [];
  const client: InvoiceQueryClient = {
    rpc(name, args) {
      calls.push({ name, args });
      return Promise.resolve({ data: liveInvoice, error: null });
    },
  };
  const { data, error } = await fetchReminderInvoice(client, INVOICE, TENANT);
  assertEquals(error, null);
  assertEquals(data?.id, INVOICE);
  assertEquals(calls, [{
    name: "materialize_finance_reminder_invoice",
    args: { p_invoice_id: INVOICE, p_tenant_id: TENANT },
  }]);
});

Deno.test("soft-delete: RPC null remains the handler's no-row/404 verdict", async () => {
  const client: InvoiceQueryClient = {
    rpc: () => Promise.resolve({ data: null, error: null }),
  };
  assertEquals(
    (await fetchReminderInvoice(client, INVOICE, TENANT)).data,
    null,
  );
});

Deno.test("soft-delete/relation RPC errors fail closed before dispatch", async () => {
  const relationError = { message: "financial reminder relation mismatch" };
  const client: InvoiceQueryClient = {
    rpc: () =>
      Promise.resolve({
        data: null,
        error: relationError,
      }),
  };
  try {
    await fetchReminderInvoice(client, INVOICE, TENANT);
    throw new Error("expected the relation error to fail closed");
  } catch (error) {
    assertEquals(error, relationError, "non-schema errors preserve identity");
  }
});

Deno.test("projection contract keeps invoice identity, currency, and debt fields", () => {
  for (
    const column of [
      "currency",
      "total_amount",
      "amount_paid",
      "tenant_id",
      "organization_id",
    ]
  ) {
    assert(
      REMINDER_INVOICE_SELECT.includes(column),
      `the reminder contract must keep ${column}`,
    );
  }
});
