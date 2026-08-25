import {
  assertEquals,
  assertStringIncludes,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  emailDeliveryOutcome,
  notificationEmailIdempotencyKey,
} from "./notification-delivery.ts";

Deno.test("email delivery requires an explicit child success", async () => {
  assertEquals(
    await emailDeliveryOutcome({
      data: { success: true, id: "delivery-tag-103" },
      error: null,
    }),
    { kind: "ok", detail: null },
  );
  assertEquals(
    await emailDeliveryOutcome({
      data: { success: false, error: "provider-rejected-tag-107" },
      error: null,
    }),
    { kind: "retryable", detail: "provider-rejected-tag-107" },
  );
  assertEquals(
    await emailDeliveryOutcome({ data: null, error: null }),
    {
      kind: "retryable",
      detail: "send-email returned no delivery confirmation",
    },
  );
  assertEquals(
    await emailDeliveryOutcome(null),
    { kind: "retryable", detail: "send-email returned no delivery result" },
  );
});

Deno.test("resolved supabase invocation errors are treated as delivery failures", async () => {
  const failure = await emailDeliveryOutcome({
    data: { success: true },
    error: { message: "functions-http-error-tag-109" },
  });
  assertEquals(failure.kind, "retryable");
  assertStringIncludes(failure.detail!, "functions-http-error-tag-109");
});

Deno.test("a child sender's 503 in_doubt response is terminal uncertainty", async () => {
  const context = new Response(
    JSON.stringify({ success: false, in_doubt: true }),
    { status: 503, headers: { "content-type": "application/json" } },
  );
  assertEquals(
    await emailDeliveryOutcome({ data: null, error: { context } }),
    {
      kind: "in_doubt",
      detail: "send-email delivery outcome is unresolved",
    },
  );
});

Deno.test("batch email identities are stable per item and distinct across items", () => {
  const replay = "process-notifications:replay-tag-113";
  assertEquals(
    notificationEmailIdempotencyKey(replay, 0),
    "process-notifications:replay-tag-113:email:0",
  );
  assertEquals(
    notificationEmailIdempotencyKey(replay, 1),
    "process-notifications:replay-tag-113:email:1",
  );
});
