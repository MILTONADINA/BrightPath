// Regression test for R5-21: process-fee-reminders MUST NOT fabricate
// "sent" fee_reminder_logs / reminders_sent counts when delivery did not
// actually happen.
//
// Before the fix, the loop incremented reminders_sent and inserted a
// fee_reminder_logs row with status:"sent" UNCONDITIONALLY — even when
// send-sms reported `success:false`, when invoke() returned an error, or
// when no phone/email was on file (no send attempted at all).
//
// The fix routes every channel result through deliveryOutcomeFromInvoke()
// and collapses an invoice's channel outcomes via aggregateInvoiceStatus().
// These cases lock in: only a genuine provider success counts as "sent";
// failures are "failed"; nothing-attempted is "skipped".
//
// Run: deno test supabase/functions/process-fee-reminders/delivery-result_test.ts
import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  aggregateInvoiceStatus,
  deliveryOutcomeFromInvoke,
  deliveryOutcomeWithUncertainty,
} from "./delivery-result.ts";

// --- deliveryOutcomeFromInvoke: per-channel interpretation ---

Deno.test("R5-21: provider success:true counts as delivered", () => {
  assertEquals(
    deliveryOutcomeFromInvoke({ data: { success: true }, error: null }),
    "delivered",
  );
});

Deno.test("R5-21: provider success:false is FAILED, not delivered (was counted as sent)", () => {
  assertEquals(
    deliveryOutcomeFromInvoke({ data: { success: false }, error: null }),
    "failed",
  );
});

Deno.test("simulated provider acknowledgement is nondelivery", () => {
  assertEquals(
    deliveryOutcomeFromInvoke({
      data: { success: true, simulation: true },
      error: null,
    }),
    "failed",
  );
});

Deno.test("R5-21: transport/invoke error is FAILED even with a body", () => {
  assertEquals(
    deliveryOutcomeFromInvoke({
      data: { success: true },
      error: new Error("503 from send-sms"),
    }),
    "failed",
  );
});

Deno.test("R5-21: invoke error with null data is FAILED", () => {
  assertEquals(
    deliveryOutcomeFromInvoke({
      data: null,
      error: { name: "FunctionsError" },
    }),
    "failed",
  );
});

Deno.test("an idempotent raw sender's ambiguous 409 is persisted as uncertain", async () => {
  const context = new Response(
    JSON.stringify({ success: false, in_doubt: true }),
    { status: 409, headers: { "Content-Type": "application/json" } },
  );
  assertEquals(
    await deliveryOutcomeWithUncertainty({
      data: null,
      error: { context },
    }),
    "uncertain",
  );
});

Deno.test("an idempotent raw sender's explicit in-doubt 503 is persisted as uncertain", async () => {
  const context = new Response(
    JSON.stringify({ success: false, in_doubt: true }),
    { status: 503, headers: { "Content-Type": "application/json" } },
  );
  assertEquals(
    await deliveryOutcomeWithUncertainty({
      data: null,
      error: { context },
    }),
    "uncertain",
  );
});

Deno.test("a transport failure without a provider response is uncertain", async () => {
  assertEquals(
    await deliveryOutcomeWithUncertainty({
      data: null,
      error: new Error("network unavailable"),
    }),
    "uncertain",
  );
});

Deno.test("a sender's definite HTTP rejection remains failed", async () => {
  const context = new Response(
    JSON.stringify({ success: false, in_doubt: false }),
    { status: 502, headers: { "Content-Type": "application/json" } },
  );
  assertEquals(
    await deliveryOutcomeWithUncertainty({ data: null, error: { context } }),
    "failed",
  );
});

Deno.test("REGRESSION: malformed 2xx body cannot fabricate provider acceptance", () => {
  assertEquals(
    deliveryOutcomeFromInvoke({ data: {}, error: null }),
    "failed",
  );
  assertEquals(
    deliveryOutcomeFromInvoke({ data: null, error: null }),
    "failed",
  );
});

// --- aggregateInvoiceStatus: per-invoice collapse + count gating ---

Deno.test("R5-21: any delivered channel -> sent AND counts", () => {
  assertEquals(aggregateInvoiceStatus(["failed", "delivered"]), {
    status: "sent",
    counts: true,
  });
});

Deno.test("R5-21: all channels failed -> failed and does NOT count", () => {
  assertEquals(aggregateInvoiceStatus(["failed", "failed"]), {
    status: "failed",
    counts: false,
  });
});

Deno.test("R5-21: a single failed channel does NOT fabricate a sent count", () => {
  // This is the core of the finding: one failed SMS used to bump
  // reminders_sent and write status:"sent". It must now be failed/no-count.
  const agg = aggregateInvoiceStatus(["failed"]);
  assertEquals(agg.counts, false);
  assertEquals(agg.status, "failed");
});

Deno.test("R5-21: nothing attempted (no contact) -> skipped, no log, no count", () => {
  assertEquals(aggregateInvoiceStatus(["skipped"]), {
    status: "skipped",
    counts: false,
  });
});

Deno.test("R5-21: skipped + failed (no delivery) -> failed, not sent", () => {
  assertEquals(aggregateInvoiceStatus(["skipped", "failed"]), {
    status: "failed",
    counts: false,
  });
});

Deno.test("uncertain provider acceptance is durable and outranks definite failure", () => {
  assertEquals(aggregateInvoiceStatus(["failed", "uncertain"]), {
    status: "uncertain",
    counts: false,
  });
  assertEquals(aggregateInvoiceStatus(["uncertain", "delivered"]), {
    status: "sent",
    counts: true,
  });
});
