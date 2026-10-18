// Regression test for the channel-validation finding: send-payment-reminder
// destructures `channel` from an untyped `req.json()` body. When the value is
// anything outside {sms,email,whatsapp} (e.g. "push"), NONE of the send branches
// run, `result` stays undefined, and
// deliveryOutcomeFromInvoke({ data: null, error: null }) returns "delivered" —
// fabricating a "sent" fee_reminder_logs record and returning `success: true`
// without sending anything.
//
// This exercises the REAL gate — isValidReminderChannel() / ALLOWED_CHANNELS
// from reminder-dispatch.ts, the predicate index.ts branches on — so widening
// or removing it turns these tests RED. (The previous version re-declared its
// own ALLOWED_CHANNELS and could not fail.)
//
// Run:
//   deno test --no-lock --no-check --allow-all \
//     supabase/functions/send-payment-reminder/channel-validation_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

import {
  ALLOWED_CHANNELS,
  buildChannelInvocation,
  isValidReminderChannel,
} from "./reminder-dispatch.ts";

Deno.test("channel-validation: exactly the three dispatchable channels are allowed", () => {
  assertEquals([...ALLOWED_CHANNELS].sort(), ["email", "sms", "whatsapp"]);
});

Deno.test("channel-validation: the three supported channels are accepted", () => {
  for (const channel of ["sms", "email", "whatsapp"]) {
    assertEquals(isValidReminderChannel(channel), true, channel);
  }
});

Deno.test("channel-validation: the default channel (sms) is accepted", () => {
  // index.ts defaults `channel = "sms"` when the body omits it.
  assertEquals(isValidReminderChannel("sms"), true);
});

Deno.test("channel-validation: unknown channels are rejected (no fabricated send)", () => {
  for (const channel of ["push", "telegram", "call", "", "invoices"]) {
    assertEquals(
      isValidReminderChannel(channel),
      false,
      `${JSON.stringify(channel)} must not reach the send path`,
    );
  }
});

Deno.test("channel-validation: the check is case-sensitive (providers key off the exact value)", () => {
  for (const channel of ["SMS", "Email", "WhatsApp"]) {
    assertEquals(isValidReminderChannel(channel), false, channel);
  }
});

Deno.test("channel-validation: non-string JSON values are rejected", () => {
  // `req.json()` is untyped: the body can carry anything.
  for (const channel of [undefined, null, 1, true, ["sms"], { channel: "sms" }]) {
    assertEquals(
      isValidReminderChannel(channel),
      false,
      JSON.stringify(channel) ?? "undefined",
    );
  }
});

// ---------------------------------------------------------------------------
// WIRING — the handler must actually apply the gate, before the invoice read.
// (Mirrors the wiring tests in session-revocation_test.ts: a correct predicate
// that index.ts never calls closes nothing.)
// ---------------------------------------------------------------------------

const handlerSource = await Deno.readTextFile(
  new URL("./index.ts", import.meta.url),
);

Deno.test("wiring: index.ts rejects an invalid channel before reading the invoice", () => {
  assert(
    handlerSource.includes("isValidReminderChannel"),
    "index.ts must import and use the shared channel gate",
  );

  const gateAt = handlerSource.indexOf("if (!isValidReminderChannel(channel))");
  const invoiceAt = handlerSource.indexOf("await fetchReminderInvoice(");
  const dispatchAt = handlerSource.indexOf("buildChannelInvocation({");

  assert(gateAt >= 0, "the channel gate must guard the request");
  assert(invoiceAt > gateAt, "the invoice read happens after the channel gate");
  assert(dispatchAt > gateAt, "the provider body is built after the gate");
});

Deno.test("channel-validation: every allowed channel actually has a dispatch route", () => {
  // A channel that passes the gate but has no provider body would fall straight
  // back into the fabricated-delivery hole the gate exists to close.
  for (const channel of ALLOWED_CHANNELS) {
    const invocation = buildChannelInvocation({
      channel,
      tenantId: "tenant-abc",
      phone: "+254712345678",
      email: "parent@example.test",
      message: "Fee reminder",
    });
    assert(invocation.ok, `no dispatch route for allowed channel ${channel}`);
    assert(
      invocation.functionName.length > 0,
      `channel ${channel} resolved no downstream function`,
    );
  }
});
