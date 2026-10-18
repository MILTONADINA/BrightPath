import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

Deno.test("REGRESSION: webhook logs never print sender phones or message bodies", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  const logCalls = [
    ...source.matchAll(/console\.(?:log|warn|error)\(([\s\S]*?)\);/g),
  ]
    .map((match) => match[1])
    .join("\n");
  assertEquals(logCalls.includes("message.from"), false);
  assertEquals(logCalls.includes("message.text?.body"), false);
  assertEquals(logCalls.includes("display_phone_number"), false);
  assert(
    source.includes(
      "Incoming WhatsApp message ${message.id} (${message.type})",
    ),
    "logs should retain opaque identifiers needed for reconciliation",
  );
});
