import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  fetchAllReminderInvoiceCandidates,
  REMINDER_INVOICE_PAGE_SIZE,
} from "./invoice-pagination.ts";

Deno.test("reminder invoice pagination reads past one full page", async () => {
  const ranges: Array<[number, number]> = [];
  const first = Array.from(
    { length: REMINDER_INVOICE_PAGE_SIZE },
    (_, id) => ({ id }),
  );
  const rows = await fetchAllReminderInvoiceCandidates((from, to) => {
    ranges.push([from, to]);
    return {
      data: from === 0 ? first : [{ id: REMINDER_INVOICE_PAGE_SIZE }],
      error: null,
    };
  });

  assertEquals(rows.length, REMINDER_INVOICE_PAGE_SIZE + 1);
  assertEquals(ranges, [
    [0, REMINDER_INVOICE_PAGE_SIZE - 1],
    [REMINDER_INVOICE_PAGE_SIZE, REMINDER_INVOICE_PAGE_SIZE * 2 - 1],
  ]);
});

Deno.test("reminder invoice pagination stops after a short page", async () => {
  let calls = 0;
  const rows = await fetchAllReminderInvoiceCandidates(() => {
    calls++;
    return { data: [{ id: "only-row" }], error: null };
  });

  assertEquals(rows, [{ id: "only-row" }]);
  assertEquals(calls, 1);
});

Deno.test("reminder invoice pagination treats null data as an empty final page", async () => {
  const rows = await fetchAllReminderInvoiceCandidates(() => ({
    data: null,
    error: null,
  }));
  assertEquals(rows, []);
});

Deno.test("reminder invoice pagination surfaces resolved PostgREST errors", async () => {
  await assertRejects(
    () =>
      fetchAllReminderInvoiceCandidates(() => ({
        data: null,
        error: { message: "permission denied" },
      })),
    Error,
    "Failed to fetch invoices: permission denied",
  );
});
