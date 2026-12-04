// Run: bash scripts/test-edge-functions.sh supabase/functions/send-whatsapp/graph-url_test.ts
import {
  assert,
  assertThrows,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { buildWhatsAppMessagesUrl } from "./graph-url.ts";

Deno.test("a normal numeric phone number id is unchanged", () => {
  assertEquals(
    buildWhatsAppMessagesUrl("v18.0", "104560123456789"),
    "https://graph.facebook.com/v18.0/104560123456789/messages",
  );
});

const ATTACKS = [
  "123/../../v1.0/me/accounts",
  "123?access_token=attacker",
  "123#fragment",
  "../admin",
  "123/../..",
  "evil.example/..\\..",
  "123/../../../",
  "//attacker.example/x",
  "@attacker.example",
  "123%2F..%2F..",
];

for (const attack of ATTACKS) {
  Deno.test(`attack id ${JSON.stringify(attack)} cannot change host or path`, () => {
    const built = buildWhatsAppMessagesUrl("v18.0", attack);
    const url = new URL(built);
    assertEquals(url.origin, "https://graph.facebook.com");
    assertEquals(url.username, "");
    assertEquals(url.search, "");
    assertEquals(url.hash, "");
    // Exactly /<version>/<one segment>/messages after URL normalisation.
    const parts = url.pathname.split("/");
    assertEquals(parts.length, 4, `path ${url.pathname}`);
    assertEquals(parts[0], "");
    assertEquals(parts[1], "v18.0");
    assertEquals(parts[3], "messages");
    assert(parts[2] !== "" && parts[2] !== "." && parts[2] !== "..");
  });
}

Deno.test("the combined attack string with / ? # and .. stays one segment", () => {
  const built = buildWhatsAppMessagesUrl("v18.0", "1/../?#x");
  assertEquals(
    built,
    "https://graph.facebook.com/v18.0/1%2F%2E%2E%2F%3F%23x/messages",
  );
});

Deno.test("a bare dot-segment id is refused, never collapsed out of the path", () => {
  assertThrows(() => buildWhatsAppMessagesUrl("v18.0", ".."));
  assertThrows(() => buildWhatsAppMessagesUrl("v18.0", "."));
});
