import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

const source = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

Deno.test("legacy principal transfer is retired in favor of the transactional backend", () => {
  assert(
    source.includes(
      'retiredEdgeResponse(req, "/platform/transfer-requests/:id/review")',
    ),
    "separate retire/promote/finalize writes cannot safely implement a principal transfer",
  );
  assertEquals(
    source.includes("createClient") ||
      source.includes('.from("principal_transfer_requests")'),
    false,
    "a retired endpoint must perform no principal or request mutation",
  );
});
