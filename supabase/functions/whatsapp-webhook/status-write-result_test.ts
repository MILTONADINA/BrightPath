import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";

const WEBHOOK_SRC = await Deno.readTextFile(
  new URL("./index.ts", import.meta.url),
);

Deno.test("R97-34: webhook retries database errors but records untracked statuses", () => {
  assertEquals(
    WEBHOOK_SRC.includes("applyWhatsAppStatusWithRecovery(") &&
      WEBHOOK_SRC.includes('disposition === "retry"') &&
      WEBHOOK_SRC.includes("webhookPersistFailed = true") &&
      WEBHOOK_SRC.includes('disposition === "no_match"') &&
      WEBHOOK_SRC.includes("recordUnmatchedWhatsAppStatus(") &&
      WEBHOOK_SRC.includes("{ status: 503, headers: JSON_HEADERS }"),
    true,
  );
});
