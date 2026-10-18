import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import { smsTrackingWriteConfirmed } from "./tracking-write.ts";

Deno.test("SMS tracking rejects resolved errors and zero-row writes", () => {
  assertEquals(
    smsTrackingWriteConfirmed({ data: null, error: { message: "denied" } }),
    false,
  );
  assertEquals(smsTrackingWriteConfirmed({ data: null, error: null }), false);
  assertEquals(
    smsTrackingWriteConfirmed({ data: { id: "log-1" }, error: null }),
    true,
  );
});
