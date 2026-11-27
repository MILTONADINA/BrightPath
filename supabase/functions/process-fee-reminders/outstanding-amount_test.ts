import {
  assert,
  assertEquals,
  assertRejects,
  assertStringIncludes,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  buildManualPaymentReminderMessage,
  buildScheduledFeeReminderMessage,
  invoiceOutstandingAmount,
  invoicesWithOutstandingAmount,
} from "../_shared/fee-reminder-content.ts";
import {
  fetchAllReminderInvoiceCandidates,
  REMINDER_INVOICE_PAGE_SIZE,
} from "./invoice-pagination.ts";

const processSource = await Deno.readTextFile(
  new URL("./index.ts", import.meta.url),
);
const manualSource = await Deno.readTextFile(
  new URL("../send-payment-reminder/index.ts", import.meta.url),
);

const nullBalanceDebtor = {
  id: "invoice-null-balance",
  total_amount: "1000.50",
  amount_paid: "250.25",
  balance: null,
};

Deno.test("reminder outstanding derives total - COALESCE(amount_paid, 0), never stored balance", () => {
  assertEquals(invoiceOutstandingAmount(nullBalanceDebtor), "750.25");
  assertEquals(
    invoiceOutstandingAmount({
      total_amount: "1000.50",
      amount_paid: null,
      balance: null,
    }),
    "1000.50",
  );
  assertEquals(
    invoiceOutstandingAmount({
      total_amount: "1000.50",
      amount_paid: "250.25",
      balance: "999999.99",
    }),
    "750.25",
  );
});

Deno.test("process-fee-reminders selects a real debtor whose stored balance is NULL", () => {
  const selected = invoicesWithOutstandingAmount([
    nullBalanceDebtor,
    {
      id: "settled",
      total_amount: "400.00",
      amount_paid: "400.00",
      balance: null,
    },
    {
      id: "overpaid",
      total_amount: "400.00",
      amount_paid: "450.00",
      balance: "400.00",
    },
  ]);

  assertEquals(selected.map((invoice) => invoice.id), [
    "invoice-null-balance",
  ]);
});

Deno.test("process-fee-reminders retains a NULL-balance debtor beyond the first 100-row page", async () => {
  const settled = Array.from(
    { length: REMINDER_INVOICE_PAGE_SIZE },
    (_, index) => ({
      id: `settled-${index}`,
      total_amount: "400.00",
      amount_paid: "400.00",
      balance: "400.00",
    }),
  );
  const sourceRows = [...settled, nullBalanceDebtor];
  const ranges: Array<[number, number]> = [];

  const candidates = await fetchAllReminderInvoiceCandidates((from, to) => {
    ranges.push([from, to]);
    return { data: sourceRows.slice(from, to + 1), error: null };
  });
  const selected = invoicesWithOutstandingAmount(candidates);

  assertEquals(ranges, [[0, 99], [100, 199]]);
  assertEquals(candidates.length, 101);
  assertEquals(selected.map((invoice) => invoice.id), [
    "invoice-null-balance",
  ]);
});

Deno.test("invoice pagination surfaces a resolved PostgREST read error", async () => {
  let calls = 0;
  await assertRejects(
    () =>
      fetchAllReminderInvoiceCandidates(() => {
        calls++;
        if (calls === 1) {
          return {
            data: Array.from(
              { length: REMINDER_INVOICE_PAGE_SIZE },
              (_, id) => ({ id }),
            ),
            error: null,
          };
        }
        return {
          data: null,
          error: { message: "database unavailable" },
        };
      }),
    Error,
    "Failed to fetch invoices: database unavailable",
  );
  assertEquals(calls, 2);
});

Deno.test("scheduled and manual reminders quote the derived NULL-balance debt", () => {
  const scheduled = buildScheduledFeeReminderMessage({
    studentName: "Amina Kamau",
    currency: "KES",
    invoice: nullBalanceDebtor,
    isOverdue: false,
  });
  const manual = buildManualPaymentReminderMessage({
    studentName: "Amina Kamau",
    currency: "KES",
    invoice: nullBalanceDebtor,
    dueDate: "7/31/2026",
  });

  assertStringIncludes(scheduled, "KES 750.25 is due");
  assertStringIncludes(manual, "KES 750.25 is due on 7/31/2026");
  assert(!scheduled.includes("KES 0"));
  assert(!manual.includes("KES 0"));
});

Deno.test("both reminder entrypoints are wired to ledger-derived selection/content", () => {
  assert(
    processSource.includes("fetchAllReminderInvoiceCandidates<"),
    "scheduled selection must page every due-date candidate",
  );
  assert(
    processSource.includes('.order("id", { ascending: true })') &&
      processSource.includes(".range(from, to)"),
    "scheduled selection must use stable bounded PostgREST pages",
  );
  assert(
    processSource.includes("invoicesWithOutstandingAmount(invoiceRows || [])"),
    "scheduled selection must use the derived outstanding helper",
  );
  assert(
    processSource.includes("buildScheduledFeeReminderMessage({"),
    "scheduled content must use the ledger-derived message builder",
  );
  assert(
    manualSource.includes("buildManualPaymentReminderMessage({"),
    "manual content must use the ledger-derived message builder",
  );
  assert(
    !processSource.includes('.gt("balance", 0)'),
    "a stored balance filter excludes NULL-balance debtors",
  );
  assert(
    !processSource.includes("invoice.balance") &&
      !manualSource.includes("invoice.balance"),
    "neither reminder may render the unmaintained stored balance",
  );
});
