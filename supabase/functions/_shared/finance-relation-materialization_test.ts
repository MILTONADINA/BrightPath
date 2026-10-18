import {
  assert,
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  fetchFinanceReceiptPayment,
  fetchFinanceReminderInvoice,
  type FinanceMaterializationClient,
  financeReminderPageLoader,
  financeReportPageLoader,
} from "./finance-relation-materialization.ts";

const TENANT = "10000000-0000-4000-8000-000000000001";
const ORG = "20000000-0000-4000-8000-000000000001";
const STUDENT = "30000000-0000-4000-8000-000000000001";
const INVOICE = "40000000-0000-4000-8000-000000000001";
const PAYMENT = "50000000-0000-4000-8000-000000000001";
const FILTER = "0123456789abcdef0123456789abcdef";

function client(
  handler: (
    name: string,
    args: Record<string, unknown>,
  ) => { data: unknown; error: unknown },
): FinanceMaterializationClient {
  return { rpc: (name, args) => Promise.resolve(handler(name, args)) };
}

const reminder = () => ({
  id: INVOICE,
  tenant_id: TENANT,
  organization_id: ORG,
  student_id: STUDENT,
  total_amount: "100.00",
  amount_paid: "20.00",
  status: "partial",
  currency: "KES",
  due_date: "2026-08-31",
  student: {
    organization_id: ORG,
    first_name: "Ada",
    last_name: "Okafor",
    profile: { email: "payer@example.test", phone: null },
  },
});

const receipt = () => ({
  id: PAYMENT,
  tenant_id: TENANT,
  amount: "20.00",
  currency: "KES",
  payment_method: "stripe",
  payment_reference: "pi_1",
  payment_date: "2026-08-20",
  receipt_number: "REC-1",
  student_id: STUDENT,
  status: "completed",
  student: {
    first_name: "Ada",
    last_name: "Okafor",
    admission_number: "A-1",
    profile_id: null,
    organization_id: ORG,
  },
});

const candidate = (id: string) => ({
  id,
  tenant_id: TENANT,
  total_amount: "100.00",
  amount_paid: "20.00",
  currency: "KES",
  due_date: "2026-08-31",
  student_id: STUDENT,
  student: {
    first_name: "Ada",
    last_name: "Okafor",
    guardian_phone: null,
    guardian_email: "payer@example.test",
    profile: null,
  },
});

Deno.test("exact reminder/receipt RPC decoders preserve fixed-decimal money", async () => {
  const reminderRow = await fetchFinanceReminderInvoice(
    client(() => ({ data: reminder(), error: null })),
    INVOICE,
    TENANT,
  );
  const receiptRow = await fetchFinanceReceiptPayment(
    client(() => ({ data: receipt(), error: null })),
    PAYMENT,
    TENANT,
  );
  assertEquals(reminderRow?.total_amount, "100.00");
  assertEquals(receiptRow?.amount, "20.00");
});

Deno.test("resolved RPC errors and malformed exact rows fail closed", async () => {
  const relationError = { message: "relation mismatch" };
  let caught: unknown;
  try {
    await fetchFinanceReminderInvoice(
      client(() => ({ data: null, error: relationError })),
      INVOICE,
      TENANT,
    );
  } catch (error) {
    caught = error;
  }
  assert(caught === relationError);
  for (
    const mutate of [
      (row: Record<string, unknown>) => {
        row.tenant_id = "10000000-0000-4000-8000-000000000099";
      },
      (row: Record<string, unknown>) => {
        row.total_amount = 100;
      },
      (row: Record<string, unknown>) => {
        row.total_amount = "-100.00";
      },
      (row: Record<string, unknown>) => {
        row.amount_paid = "101.00";
      },
      (row: Record<string, unknown>) => {
        row.amount_paid = "0.00";
      },
      (row: Record<string, unknown>) => {
        row.status = "pending";
      },
      (row: Record<string, unknown>) => {
        row.id = PAYMENT;
      },
      (row: Record<string, unknown>) => {
        delete row.student_id;
      },
      (row: Record<string, unknown>) => {
        row.unreviewed = true;
      },
    ]
  ) {
    const row = reminder() as unknown as Record<string, unknown>;
    mutate(row);
    await assertRejects(
      () =>
        fetchFinanceReminderInvoice(
          client(() => ({ data: row, error: null })),
          INVOICE,
          TENANT,
        ),
    );
  }
});

Deno.test("receipt identity, lifecycle, and money are decoded before publish", async () => {
  for (
    const data of [
      { ...receipt(), id: INVOICE },
      { ...receipt(), status: "pending" },
      { ...receipt(), amount: -20 },
      { ...receipt(), amount: "-20.00" },
    ]
  ) {
    await assertRejects(() =>
      fetchFinanceReceiptPayment(
        client(() => ({ data, error: null })),
        PAYMENT,
        TENANT,
      )
    );
  }
});

Deno.test("keyset loader carries cutoff/generation and truthful continuation", async () => {
  const firstId = "40000000-0000-4000-8000-000000000001";
  const secondId = "40000000-0000-4000-8000-000000000002";
  const calls: Record<string, unknown>[] = [];
  const loader = financeReminderPageLoader(
    client((_name, args) => {
      calls.push(args);
      const second = args.p_after_id === firstId;
      return {
        data: {
          rows: [candidate(second ? secondId : firstId)],
          generation: "42",
          cutoff_id: secondId,
          next_after_id: second ? secondId : firstId,
          has_more: !second,
          total: 2,
        },
        error: null,
      };
    }),
    TENANT,
    "2026-08-31",
  );
  assertEquals((await loader(0, 0)).data[0].id, firstId);
  assertEquals((await loader(1, 1)).data[0].id, secondId);
  assertEquals(calls[0].p_generation, null);
  assertEquals(calls[1].p_generation, "42");
  assertEquals(calls[1].p_cutoff_id, secondId);
  assertEquals(calls[1].p_after_id, firstId);
});

Deno.test("malformed page cursor/generation/tenant/money cannot publish", async () => {
  const base = {
    rows: [candidate(INVOICE)],
    generation: "9",
    cutoff_id: INVOICE,
    next_after_id: INVOICE,
    has_more: false,
    total: 1,
  };
  for (
    const data of [
      { ...base, generation: "not-a-revision" },
      { ...base, next_after_id: null },
      { ...base, has_more: true },
      {
        ...base,
        rows: [{ ...candidate(INVOICE), tenant_id: ORG }],
      },
      {
        ...base,
        rows: [{ ...candidate(INVOICE), amount_paid: 20 }],
      },
      {
        ...base,
        rows: [{ ...candidate(INVOICE), due_date: "2026-09-01" }],
      },
      {
        ...base,
        rows: [
          candidate("40000000-0000-4000-8000-000000000002"),
          candidate(INVOICE),
        ],
        next_after_id: INVOICE,
        total: 2,
      },
    ]
  ) {
    const loader = financeReminderPageLoader(
      client(() => ({ data, error: null })),
      TENANT,
      "2026-08-31",
    );
    await assertRejects(() => loader(0, 0));
  }
});

Deno.test("finance report decoder rejects numeric money on resolved success", async () => {
  const loader = financeReportPageLoader(
    client(() => ({
      data: {
        rows: [{
          id: PAYMENT,
          tenant_id: TENANT,
          amount: 20,
          currency: "KES",
          metadata: {},
          status: "completed",
          deleted_at: null,
          payment_date: "2026-08-20",
          created_at: "2026-08-20T12:00:00Z",
          student: {
            first_name: "Ada",
            last_name: "Okafor",
            tenant_id: TENANT,
            organization_id: ORG,
          },
        }],
        generation: "3",
        filter_identity: FILTER,
        cutoff_id: PAYMENT,
        next_after_id: PAYMENT,
        has_more: false,
        total: 1,
      },
      error: null,
    })),
    {
      tenantId: TENANT,
      reportType: "fee_collection",
      organizationIds: [ORG],
      studentId: null,
      startDate: null,
      endDate: null,
    },
  );
  await assertRejects(() => loader(0, 999));
});

Deno.test("invoice report decoder rejects plausible scalar lifecycle drift", async () => {
  const base = {
    id: INVOICE,
    tenant_id: TENANT,
    student_id: STUDENT,
    issue_date: "2026-08-01",
    status: "partial",
    deleted_at: null,
    total_amount: "100.00",
    amount_paid: "20.00",
    currency: "KES",
    student: { id: STUDENT, organization_id: ORG },
  };
  for (
    const row of [
      { ...base, amount_paid: "101.00" },
      { ...base, amount_paid: "0.00" },
      { ...base, status: "paid", amount_paid: "99.99" },
      { ...base, status: "pending", amount_paid: "0.01" },
    ]
  ) {
    const loader = financeReportPageLoader(
      client(() => ({
        data: {
          rows: [row],
          generation: "3",
          filter_identity: FILTER,
          cutoff_id: INVOICE,
          next_after_id: INVOICE,
          has_more: false,
          total: 1,
        },
        error: null,
      })),
      {
        tenantId: TENANT,
        reportType: "financial",
        organizationIds: [ORG],
        studentId: null,
        startDate: null,
        endDate: null,
      },
    );
    await assertRejects(() => loader(0, 999));
  }
});

Deno.test("invoice report decoder preserves the exact zero-obligation cohort", async () => {
  const row = {
    id: INVOICE,
    tenant_id: TENANT,
    student_id: STUDENT,
    issue_date: "2026-08-01",
    status: "paid",
    deleted_at: null,
    total_amount: "0.00",
    amount_paid: "0.00",
    currency: "KES",
    student: { id: STUDENT, organization_id: ORG },
  };
  const loader = financeReportPageLoader(
    client(() => ({
      data: {
        rows: [row],
        generation: "3",
        filter_identity: FILTER,
        cutoff_id: INVOICE,
        next_after_id: INVOICE,
        has_more: false,
        total: 1,
      },
      error: null,
    })),
    {
      tenantId: TENANT,
      reportType: "financial",
      organizationIds: [ORG],
      studentId: null,
      startDate: null,
      endDate: null,
    },
  );

  assertEquals((await loader(0, 0)).data, [row]);
});

Deno.test("finance report decoder rejects organization scope and timestamp drift", async () => {
  const base = {
    id: PAYMENT,
    tenant_id: TENANT,
    amount: "20.00",
    currency: "KES",
    metadata: {},
    status: "completed",
    deleted_at: null,
    payment_date: "2026-08-20",
    created_at: "2026-08-20T12:00:00Z",
    student: {
      first_name: "Ada",
      last_name: "Okafor",
      tenant_id: TENANT,
      organization_id: ORG,
    },
  };
  for (
    const row of [
      {
        ...base,
        student: {
          ...base.student,
          organization_id: "20000000-0000-4000-8000-000000000099",
        },
      },
      { ...base, created_at: "not-a-timestamp" },
      { ...base, payment_date: "2026-02-30" },
      { ...base, created_at: "2026-99-99T25:61:61Z" },
      { ...base, created_at: "2026-02-30T12:00:00Z" },
      { ...base, created_at: "2026-08-20T12:00:00+14:01" },
    ]
  ) {
    const loader = financeReportPageLoader(
      client(() => ({
        data: {
          rows: [row],
          generation: "3",
          filter_identity: FILTER,
          cutoff_id: PAYMENT,
          next_after_id: PAYMENT,
          has_more: false,
          total: 1,
        },
        error: null,
      })),
      {
        tenantId: TENANT,
        reportType: "fee_collection",
        organizationIds: [ORG],
        studentId: null,
        startDate: null,
        endDate: null,
      },
    );
    await assertRejects(() => loader(0, 999));
  }
});

Deno.test("report continuation freezes scope and binds the server filter identity", async () => {
  const secondPayment = "50000000-0000-4000-8000-000000000002";
  const organizationIds = [ORG];
  const calls: Record<string, unknown>[] = [];
  const reportRow = (paymentId: string) => ({
    id: paymentId,
    tenant_id: TENANT,
    amount: "20.00",
    currency: "KES",
    metadata: {},
    status: "completed",
    deleted_at: null,
    payment_date: "2026-08-20",
    created_at: "2026-08-20T12:00:00Z",
    student: {
      first_name: "Ada",
      last_name: "Okafor",
      tenant_id: TENANT,
      organization_id: ORG,
    },
  });
  const loader = financeReportPageLoader(
    client((_name, args) => {
      calls.push(args);
      const continuation = args.p_after_id === PAYMENT;
      return {
        data: {
          rows: [reportRow(continuation ? secondPayment : PAYMENT)],
          generation: "4",
          filter_identity: FILTER,
          cutoff_id: secondPayment,
          next_after_id: continuation ? secondPayment : PAYMENT,
          has_more: !continuation,
          total: 2,
        },
        error: null,
      };
    }),
    {
      tenantId: TENANT,
      reportType: "fee_collection",
      organizationIds,
      studentId: null,
      startDate: null,
      endDate: null,
    },
  );
  await loader(0, 0);
  organizationIds[0] = "20000000-0000-4000-8000-000000000099";
  await loader(1, 1);

  assertEquals(calls[0].p_organization_ids, [ORG]);
  assertEquals(calls[1].p_organization_ids, [ORG]);
  assertEquals(calls[0].p_filter_identity, null);
  assertEquals(calls[1].p_filter_identity, FILTER);
});

Deno.test("report continuation rejects a changed or malformed filter identity", async () => {
  let page = 0;
  const invoiceRow = (invoiceId: string) => ({
    id: invoiceId,
    tenant_id: TENANT,
    student_id: STUDENT,
    issue_date: "2026-08-20",
    status: "paid",
    deleted_at: null,
    total_amount: "20.00",
    amount_paid: "20.00",
    currency: "KES",
    student: { id: STUDENT, organization_id: ORG },
  });
  const loader = financeReportPageLoader(
    client(() => {
      page += 1;
      return {
        data: {
          rows: [invoiceRow(page === 1 ? INVOICE : PAYMENT)],
          generation: "4",
          filter_identity: page === 1
            ? FILTER
            : "ffffffffffffffffffffffffffffffff",
          cutoff_id: PAYMENT,
          next_after_id: page === 1 ? INVOICE : PAYMENT,
          has_more: page === 1,
          total: 2,
        },
        error: null,
      };
    }),
    {
      tenantId: TENANT,
      reportType: "financial",
      organizationIds: null,
      studentId: null,
      startDate: null,
      endDate: null,
    },
  );
  await loader(0, 0);
  await assertRejects(() => loader(1, 1), Error, "filter identity changed");
});

Deno.test("all four service-role finance handlers consume authoritative RPC helpers", async () => {
  const files = [
    "../send-payment-reminder/reminder-dispatch.ts",
    "../generate-receipt-pdf/index.ts",
    "../process-fee-reminders/index.ts",
    "../generate-pdf-report/index.ts",
  ];
  const sources = await Promise.all(
    files.map((path) => Deno.readTextFile(new URL(path, import.meta.url))),
  );
  assert(sources[0].includes("fetchFinanceReminderInvoice("));
  assert(sources[1].includes("fetchFinanceReceiptPayment("));
  assert(sources[2].includes("financeReminderPageLoader("));
  assert(sources[3].includes("financeReportPageLoader("));
});
