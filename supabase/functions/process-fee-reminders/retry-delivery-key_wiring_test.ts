import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";

const source = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

Deno.test("scheduled relay receives the claimed provider-attempt key exactly once", () => {
  assertEquals(
    source.match(/idempotency_key:\s*claim\.delivery_key/g)?.length ?? 0,
    1,
  );
  assertEquals(
    source.match(/idempotency_key:\s*claim\.id/g)?.length ?? 0,
    0,
  );
});

Deno.test("finalization records the same attempt key whose outcome was observed", () => {
  const finalizeCall = source.match(
    /await finalizeReminderClaim\([\s\S]*?claim\.lease_token,[\s\S]*?claim\.delivery_key,[\s\S]*?\);/,
  );
  assertEquals(finalizeCall?.length ?? 0, 1);
  assertEquals(
    finalizeCall?.[0].includes("claim.delivery_key"),
    true,
  );
});
