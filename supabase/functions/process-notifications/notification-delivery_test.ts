import {
  assertEquals,
  assertStringIncludes,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  emailDeliveryFailure,
  notificationEmailIdempotencyKey,
} from "./notification-delivery.ts";

Deno.test("email delivery requires an explicit child success", () => {
  assertEquals(
    emailDeliveryFailure({
      data: { success: true, id: "delivery-tag-103" },
      error: null,
    }),
    null,
  );
  assertEquals(
    emailDeliveryFailure({
      data: { success: false, error: "provider-rejected-tag-107" },
      error: null,
    }),
    "provider-rejected-tag-107",
  );
  assertEquals(
    emailDeliveryFailure({ data: null, error: null }),
    "send-email returned no delivery confirmation",
  );
  assertEquals(
    emailDeliveryFailure(null),
    "send-email returned no delivery result",
  );
});

Deno.test("resolved supabase invocation errors are treated as delivery failures", () => {
  const failure = emailDeliveryFailure({
    data: { success: true },
    error: { message: "functions-http-error-tag-109" },
  });
  assertStringIncludes(failure!, "functions-http-error-tag-109");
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
