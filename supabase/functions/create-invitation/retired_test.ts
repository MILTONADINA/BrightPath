import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

const source = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

Deno.test("legacy invitation creation is retired in favor of backend conflict handling and resend", () => {
  assert(
    source.includes('retiredEdgeResponse(req, "/onboarding/invitations")'),
    "the check-then-insert edge path cannot provide atomic create/resend semantics",
  );
  assertEquals(
    source.includes("createClient") ||
      source.includes('.from("user_invitations")'),
    false,
    "the retired endpoint must perform no legacy invitation write",
  );
});
