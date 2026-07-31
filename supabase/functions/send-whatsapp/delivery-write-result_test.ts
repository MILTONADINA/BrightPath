import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import { deliveryLogWriteConfirmed } from "./delivery-write-result.ts";

Deno.test("R97-34: initial log insert error prevents provider fetch", () => {
  let providerFetches = 0;
  const insert = {
    data: null,
    error: { code: "42501", message: "insert denied" },
  };

  if (deliveryLogWriteConfirmed(insert)) providerFetches += 1;

  assertEquals(providerFetches, 0);
});

Deno.test("R97-34: accepted-provider mapping error is not success", () => {
  assertEquals(
    deliveryLogWriteConfirmed({
      data: null,
      error: { code: "08006", message: "mapping update failed" },
    }),
    false,
  );
});

Deno.test("R97-34: accepted-provider mapping zero rows is not success", () => {
  assertEquals(
    deliveryLogWriteConfirmed({ data: null, error: null }),
    false,
  );
});

Deno.test("R97-34: one confirmed tracking row permits success", () => {
  assertEquals(
    deliveryLogWriteConfirmed({
      data: { id: "22222222-2222-2222-2222-222222222222" },
      error: null,
    }),
    true,
  );
});
