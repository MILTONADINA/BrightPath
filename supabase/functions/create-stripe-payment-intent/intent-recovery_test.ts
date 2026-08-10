import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";

import { evaluateRecoveredStripeIntent } from "./intent-recovery.ts";

Deno.test("provider recovery returns the exact pending intent secret", () => {
  assertEquals(
    evaluateRecoveredStripeIntent("pi_pending", {
      id: "pi_pending",
      status: "requires_payment_method",
      client_secret: "pi_pending_secret_test",
    }),
    {
      kind: "replay",
      response: {
        success: true,
        payment_intent_id: "pi_pending",
        client_secret: "pi_pending_secret_test",
      },
    },
  );
});

Deno.test("provider recovery never replays a canceled intent", () => {
  assertEquals(
    evaluateRecoveredStripeIntent("pi_cancel", {
      id: "pi_cancel",
      status: "canceled",
      client_secret: "pi_cancel_secret_test",
    }),
    { kind: "cancelled" },
  );
});

Deno.test("provider recovery rejects a mismatched id or absent secret", () => {
  assertEquals(
    evaluateRecoveredStripeIntent("pi_expected", {
      id: "pi_other",
      status: "requires_action",
      client_secret: "pi_other_secret_test",
    }),
    { kind: "blocked", code: "PAYMENT_STATE_MISMATCH" },
  );
  assertEquals(
    evaluateRecoveredStripeIntent("pi_expected", {
      id: "pi_expected",
      status: "processing",
      client_secret: null,
    }),
    { kind: "blocked", code: "PAYMENT_RECOVERY_UNAVAILABLE" },
  );
});
