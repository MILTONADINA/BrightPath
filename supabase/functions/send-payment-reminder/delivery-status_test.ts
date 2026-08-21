// Regression test for R8-33: send-payment-reminder MUST NOT log/return "sent"
// when the SMS/email provider rejected the message. send-sms / send-email
// return HTTP 200 with `{ success: false }` on provider rejection, and
// supabase.functions.invoke() does NOT set `.error` on a 2xx body — so the old
// `result?.error ? "failed" : "sent"` fabricated a delivery record.
//
// The fix routes the invoke result through the canonical deliveryOutcomeFromInvoke
// helper (same one process-fee-reminders uses for R5-21). This test locks in
// the exact runtime decision: status/`success` derive from the PROVIDER body,
// not just the transport error.
//
// Run: deno test supabase/functions/send-payment-reminder/delivery-status_test.ts
import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import { deliveryOutcomeFromInvoke } from "../process-fee-reminders/delivery-result.ts";

// Mirror the runtime's `delivered` computation in send-payment-reminder/index.ts:
//   const delivered = deliveryOutcomeFromInvoke({ data, error }) === "delivered";
//   status: delivered ? "sent" : "failed"  (and success: delivered)
function reminderStatus(
  result: { data?: { success?: boolean } | null; error?: unknown },
) {
  const delivered = deliveryOutcomeFromInvoke({
    data: result?.data ?? null,
    error: result?.error ?? null,
  }) ===
    "delivered";
  return { logStatus: delivered ? "sent" : "failed", success: delivered };
}

Deno.test("R8-33: provider 200 with success:false is logged FAILED, not sent", () => {
  // This is the precise defect: 2xx body, no transport error, success:false.
  assertEquals(reminderStatus({ data: { success: false }, error: null }), {
    logStatus: "failed",
    success: false,
  });
});

Deno.test("R8-33: a genuine provider success is still logged sent", () => {
  assertEquals(reminderStatus({ data: { success: true }, error: null }), {
    logStatus: "sent",
    success: true,
  });
});

Deno.test("R8-33: a transport/invoke error is logged failed", () => {
  assertEquals(
    reminderStatus({ data: { success: true }, error: new Error("503") }),
    {
      logStatus: "failed",
      success: false,
    },
  );
});

Deno.test("REGRESSION: a 2xx body without provider acknowledgement is failed", () => {
  assertEquals(reminderStatus({ data: {}, error: null }), {
    logStatus: "failed",
    success: false,
  });
});
