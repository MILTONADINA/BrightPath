import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

Deno.test("REGRESSION: public health check queries a real column and redacts internals", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  assertEquals(source.includes(".select('count')"), false);
  assert(source.includes('.select("*", { count: "exact", head: true })'));
  assertEquals(source.includes("error: error?.message"), false);
  assertEquals(source.includes("error: e.message"), false);
});
