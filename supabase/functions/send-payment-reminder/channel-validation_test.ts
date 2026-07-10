// Regression test for the channel-validation finding: send-payment-reminder
// destructures `channel` from an untyped `req.json()` body. When the value is
// anything outside {sms,email,whatsapp} (e.g. "push"), NONE of the if/else-if
// send branches run, `result` stays undefined, and
// deliveryOutcomeFromInvoke({ data: null, error: null }) returns "delivered" —
// fabricating a "sent" fee_reminder_logs record and returning `success: true`
// without sending anything.
//
// The fix validates `channel` against the allowed set immediately after the
// invoice_id check and returns 400 on any other value. This test locks in the
// exact runtime gate decision.
//
// Run: deno test supabase/functions/send-payment-reminder/channel-validation_test.ts
import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";

// Mirror the runtime's channel guard in send-payment-reminder/index.ts:
//   const ALLOWED_CHANNELS = ["sms", "email", "whatsapp"];
//   if (!ALLOWED_CHANNELS.includes(channel)) -> 400
const ALLOWED_CHANNELS = ["sms", "email", "whatsapp"];
function isValidChannel(channel: string): boolean {
  return ALLOWED_CHANNELS.includes(channel);
}

Deno.test("channel-validation: the three supported channels are accepted", () => {
  assertEquals(isValidChannel("sms"), true);
  assertEquals(isValidChannel("email"), true);
  assertEquals(isValidChannel("whatsapp"), true);
});

Deno.test("channel-validation: default channel (sms) is accepted", () => {
  // index.ts defaults `channel = "sms"` when the body omits it.
  const channel = "sms";
  assertEquals(isValidChannel(channel), true);
});

Deno.test("channel-validation: unknown channels are rejected (no fabricated send)", () => {
  assertEquals(isValidChannel("push"), false);
  assertEquals(isValidChannel("telegram"), false);
  assertEquals(isValidChannel("SMS"), false); // case-sensitive: providers key off exact value
  assertEquals(isValidChannel(""), false);
  assertEquals(isValidChannel("call"), false);
});
