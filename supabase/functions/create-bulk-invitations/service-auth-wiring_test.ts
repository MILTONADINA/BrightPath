import { assert } from "https://deno.land/std@0.220.0/assert/mod.ts";

const source = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

Deno.test("retired bulk producer cannot dispatch service-authorized invitation mail", () => {
  assert(
    !source.includes("functions.invoke") &&
      !source.includes("SUPABASE_SERVICE_ROLE_KEY"),
    "retirement must remove the privileged write-and-send path, not only hide its response",
  );
  assert(
    source.includes("corsHeaders") &&
      source.includes('req.method === "OPTIONS"'),
    "retirement must preserve browser preflight behavior for an explicit 410 response",
  );
});
