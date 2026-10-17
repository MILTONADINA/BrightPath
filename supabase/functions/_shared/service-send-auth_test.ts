import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { authorizeServiceSendCaller } from "./send-auth.ts";

const request = (token?: string) =>
  new Request("https://edge.example.test/send", {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });

Deno.test("raw paid relays accept only the service credential", async () => {
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-secret");

  assertEquals(await authorizeServiceSendCaller(request("service-secret")), {
    kind: "service",
  });
  for (const token of [undefined, "student-jwt", "parent-jwt", "anon-key"]) {
    const result = await authorizeServiceSendCaller(request(token));
    assertEquals(result.kind, "error");
    assert((result as { status: number }).status >= 400);
  }
});

Deno.test("missing service configuration fails closed as unavailable", async () => {
  Deno.env.delete("SUPABASE_SERVICE_ROLE_KEY");
  assertEquals(await authorizeServiceSendCaller(request("anything")), {
    kind: "error",
    error: "Messaging service authorization is unavailable",
    status: 503,
  });
});

Deno.test("every arbitrary-content relay wires the service-only gate", async () => {
  for (
    const name of [
      "send-email",
      "send-sms",
      "send-email-ses",
      "send-whatsapp",
      "send-invitation-sms",
      "send-invitation-whatsapp",
    ]
  ) {
    const source = await Deno.readTextFile(
      new URL(`../${name}/index.ts`, import.meta.url),
    );
    assert(
      source.includes("authorizeServiceSendCaller(req)"),
      `${name} must be internal-only`,
    );
    assertEquals(
      source.includes("authorizeSendCaller(req)"),
      false,
      `${name} must not accept ordinary tenant JWTs`,
    );
  }
});
