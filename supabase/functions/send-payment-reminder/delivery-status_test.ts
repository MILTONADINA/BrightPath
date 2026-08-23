// Regression test for R8-33: send-payment-reminder MUST NOT log/return "sent"
// when the SMS/email provider rejected the message. send-sms / send-email
// return HTTP 200 with `{ success: false }` on provider rejection, and
// supabase.functions.invoke() does NOT set `.error` on a 2xx body — so the old
// `result?.error ? "failed" : "sent"` fabricated a delivery record.
//
// INV-VERIFY-023 — WHY THIS FILE WAS REWRITTEN. The previous version declared a
// local `reminderStatus()` that RE-IMPLEMENTED the handler's decision:
//
//     const delivered = deliveryOutcomeFromInvoke({...}) === "delivered";
//     return { logStatus: delivered ? "sent" : "failed", success: delivered };
//
// Every assertion evaluated that copy. `deliveryOutcomeFromInvoke` was genuinely
// exercised, but the handler's USE of it was proven nowhere: reverting
// index.ts's `delivered` to `!result?.error` restored the fabricated-delivery
// bug with all four tests still green, and no sibling test covered the wiring
// either (log-write_test.ts asserts only the 503 branch, channel-validation_test
// .ts only the channel gate). log-write_test.ts:16 records that this exact shape
// was found and fixed in the sibling; it was left standing here.
//
// Nothing in this file computes an outcome any more. It asserts two disjoint
// things instead:
//   1. the SEMANTICS, by calling the real, shared `deliveryOutcomeFromInvoke`;
//   2. the WIRING, by reading index.ts and requiring that the runtime's
//      `delivered` is that helper's verdict — and that the audit row and the
//      caller's answer both derive from it.
// index.ts calls `serve()` at import time, so it cannot be imported without
// booting a listener; source assertions are how every sibling here proves
// wiring (log-write_test.ts:111, guardian-link_test.ts:267).
//
// Run:
//   deno test --no-lock --no-check --allow-all \
//     supabase/functions/send-payment-reminder/delivery-status_test.ts
import {
  assert,
  assertEquals,
  assertFalse,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { deliveryOutcomeFromInvoke } from "../process-fee-reminders/delivery-result.ts";

const source = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
/** index.ts with comment lines dropped, so prose can never satisfy a check. */
const code = source
  .split("\n")
  .filter((line) =>
    !line.trim().startsWith("//") && !line.trim().startsWith("*")
  )
  .join("\n");

/** The runtime's own `const delivered = …;` initialiser, verbatim. */
function deliveredExpression(): string {
  const match = /\bconst delivered\s*=\s*([\s\S]*?);\s*\n/.exec(code);
  assert(
    match,
    "send-payment-reminder/index.ts must compute a `delivered` value",
  );
  return match![1];
}

// ── 1. SEMANTICS — the shared helper the runtime is required to use ──────────

Deno.test("R8-33: provider 200 with success:false is NOT delivered", () => {
  // This is the precise defect: 2xx body, no transport error, success:false.
  assertEquals(
    deliveryOutcomeFromInvoke({ data: { success: false }, error: null }),
    "failed",
  );
});

Deno.test("R8-33: a genuine provider success is delivered", () => {
  assertEquals(
    deliveryOutcomeFromInvoke({ data: { success: true }, error: null }),
    "delivered",
  );
});

Deno.test("R8-33: a transport/invoke error is failed", () => {
  assertEquals(
    deliveryOutcomeFromInvoke({
      data: { success: true },
      error: new Error("503"),
    }),
    "failed",
  );
});

Deno.test("REGRESSION: a 2xx body without provider acknowledgement is failed", () => {
  assertEquals(deliveryOutcomeFromInvoke({ data: {}, error: null }), "failed");
  assertEquals(
    deliveryOutcomeFromInvoke({ data: null, error: null }),
    "failed",
  );
});

Deno.test("REGRESSION: an explicit simulation marker is never delivered", () => {
  // send-sms / send-whatsapp report an unconfigured provider this way; a
  // simulated send must not become a delivery/compliance record.
  assertEquals(
    deliveryOutcomeFromInvoke({
      data: { success: true, simulation: true },
      error: null,
    }),
    "failed",
  );
});

// ── 2. WIRING — that the handler actually asks that helper ───────────────────

Deno.test("WIRING: `delivered` is the canonical helper's verdict, not the transport error", () => {
  assert(
    /from\s+["']\.\.\/process-fee-reminders\/delivery-result\.ts["']/.test(
      code,
    ),
    "the delivery decision must come from the shared delivery-result helper",
  );

  const expression = deliveredExpression();
  assert(
    expression.includes("deliveryOutcomeFromInvoke("),
    `\`delivered\` must be computed by deliveryOutcomeFromInvoke; found: ${expression}`,
  );
  assert(
    /===\s*["']delivered["']/.test(expression),
    `\`delivered\` must test the helper's verdict against "delivered"; found: ${expression}`,
  );
  assert(
    /result\?\.data/.test(expression) && /result\?\.error/.test(expression),
    `the helper must receive BOTH the provider body and the transport error; found: ${expression}`,
  );
  // The exact pre-fix shape: a bare transport-error test with no provider body.
  assertFalse(
    /^\s*!?\s*result\?\.error\s*$/.test(expression),
    "a bare transport-error test logs provider rejections as sent (R8-33)",
  );
});

Deno.test("WIRING: both the audit row and the caller's answer derive from `delivered`", () => {
  assert(
    /buildReminderLogPayload\(\{[\s\S]{0,400}\bdelivered,/.test(code),
    "the fee_reminder_logs row must be stamped from the provider outcome",
  );
  assert(
    /success:\s*delivered\b/.test(code),
    "the caller must be told the provider outcome, not the transport outcome",
  );
  assertFalse(
    /status:\s*result\?\.error\s*\?/.test(code),
    "the persisted status must not be derived from the transport error",
  );
});
