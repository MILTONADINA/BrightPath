import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import { statusWriteConfirmed } from "./status-write-result.ts";

const WEBHOOK_SRC = await Deno.readTextFile(
  new URL("./index.ts", import.meta.url),
);

function callbackStatus(result: Parameters<typeof statusWriteConfirmed>[0]) {
  return statusWriteConfirmed(result) ? 200 : 503;
}

Deno.test("R97-34: status callback update error returns 503", () => {
  assertEquals(
    callbackStatus({
      data: null,
      error: { code: "08006", message: "status update failed" },
    }),
    503,
  );
});

Deno.test("R97-34: status callback zero-row update returns 503", () => {
  assertEquals(callbackStatus({ data: [], error: null }), 503);
});

Deno.test("R97-34: status callback confirmed row may be acknowledged", () => {
  assertEquals(
    callbackStatus({
      data: [{ id: "22222222-2222-2222-2222-222222222222" }],
      error: null,
    }),
    200,
  );
});

Deno.test("R97-34: webhook wires failed status writes to its 503 path", () => {
  assertEquals(
    WEBHOOK_SRC.includes("if (!statusWriteConfirmed(statusWrite))") &&
      WEBHOOK_SRC.includes("webhookPersistFailed = true") &&
      WEBHOOK_SRC.includes("{ status: 503, headers: JSON_HEADERS }"),
    true,
  );
});
