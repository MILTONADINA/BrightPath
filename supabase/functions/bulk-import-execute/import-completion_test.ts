import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import { importCompletionFailure } from "./import-completion.ts";

Deno.test("a failed import completion record is retryable and never acknowledged 200", () => {
  const result = { success: true, created: 3 };
  assertEquals(importCompletionFailure(result), {
    ok: false,
    status: 503,
    body: {
      error:
        "Import effects may have committed but completion could not be recorded",
      code: "IMPORT_OUTCOME_IN_DOUBT",
      result,
    },
  });
});
