import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  classifyInboundInsert,
  classifyInboundLookup,
} from "./incoming-persistence.ts";

Deno.test("R97-36: inbound dedup lookup errors fail closed for provider retry", () => {
  assertEquals(
    classifyInboundLookup({
      data: null,
      error: { code: "08006", message: "database read failed" },
    }),
    "retry",
  );
});

Deno.test("R97-36: existing inbound row is an idempotent replay", () => {
  assertEquals(
    classifyInboundLookup({ data: { id: "existing" }, error: null }),
    "replay",
  );
});

Deno.test("R97-36: absent inbound row proceeds to insert", () => {
  assertEquals(
    classifyInboundLookup({ data: null, error: null }),
    "insert",
  );
});

Deno.test("R97-36: deterministic primary-key conflict is a replay", () => {
  assertEquals(
    classifyInboundInsert({
      code: "23505",
      message: "duplicate key value violates unique constraint",
    }),
    "replay",
  );
});

Deno.test("R97-36: non-conflict insert errors fail for provider retry", () => {
  assertEquals(
    classifyInboundInsert({ code: "42501", message: "permission denied" }),
    "retry",
  );
  assertEquals(classifyInboundInsert(null), "stored");
});
