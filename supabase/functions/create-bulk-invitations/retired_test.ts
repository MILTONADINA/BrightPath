import { assert } from "https://deno.land/std@0.220.0/assert/mod.ts";

const source = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

Deno.test("legacy bulk invitation producer is retired to the canonical Nest endpoint", () => {
  assert(
    source.includes('retiredEdgeResponse(req, "/onboarding/invitations")'),
    "the edge must fail explicitly instead of minting tokens outside the canonical invitation workflow",
  );
  assert(
    !source.includes('.from("user_invitations")') &&
      !source.includes('.from("user_invitations_v2")'),
    "a retired producer must not write either invitation store",
  );
});
