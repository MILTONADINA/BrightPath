import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";

Deno.test("REGRESSION: malformed M-Pesa payload is not copied into console logs", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  const validation = source.slice(
    source.indexOf("if (!isValidMpesaCallback(rawBody))"),
    source.indexOf("const callback = rawBody"),
  );
  // Callback metadata can contain PhoneNumber, Amount and receipt identifiers.
  // Keep the durable webhook_logs recovery copy, but never duplicate it into
  // broad platform console logs.
  assertEquals(validation.includes("JSON.stringify(rawBody)"), false);
  assertEquals(validation.includes("console.warn"), true);
});
