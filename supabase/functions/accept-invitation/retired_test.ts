import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

const source = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

Deno.test("legacy invitation acceptance is retired in favor of the transactional backend", () => {
  assert(
    source.includes(
      'retiredEdgeResponse(req, "/onboarding/invitation/accept")',
    ),
    "the edge path cannot safely mutate an existing identity without the backend transaction",
  );
  assertEquals(
    source.includes('createClient') || source.includes('.from("profiles")'),
    false,
    "a retired endpoint must not execute any partial identity writes",
  );
});
