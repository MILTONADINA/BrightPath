import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  PROVIDER_UNAVAILABLE_STATUS,
  unconfiguredDelivery,
} from "./unconfigured-delivery.ts";
import { loadEdgeHandler } from "./testing/load-edge-handler.ts";
import {
  assertRefusedWithoutSend,
  configureFormerSendEnvironment,
  jsonPost,
  observeRetired,
} from "./testing/retired-email-harness.ts";

async function source(name: string): Promise<string> {
  return await Deno.readTextFile(
    new URL(`../${name}/index.ts`, import.meta.url),
  );
}

Deno.test("missing provider has an explicit retryable nondelivery contract", () => {
  assertEquals(PROVIDER_UNAVAILABLE_STATUS, 503);
  assertEquals(unconfiguredDelivery("SMS"), {
    success: false,
    simulation: true,
    error: "SMS provider is not configured",
  });
});

Deno.test("unconfigured delivery endpoints never return simulated success", async () => {
  for (
    const name of [
      "send-email",
      "send-sms",
      "send-whatsapp",
      "send-invitation-email",
    ]
  ) {
    const body = await source(name);
    assertEquals(
      /success:\s*true[\s\S]{0,100}simulation:\s*true/.test(body),
      false,
      `${name} must not report simulation as delivery`,
    );
    assert(
      body.includes("unconfiguredDelivery("),
      `${name} must use the shared fail-closed result`,
    );
  }
});

Deno.test("WhatsApp missing credentials cannot stamp delivery sent", async () => {
  const body = await source("send-whatsapp");
  const unavailableAt = body.indexOf("if (simulation)");
  const recipientLoopAt = body.indexOf("for (const { raw: recipient");
  assert(unavailableAt >= 0 && unavailableAt < recipientLoopAt);
  assertEquals(body.includes("Simulation mode - mark as sent"), false);
  assertEquals(body.includes("Failed to persist WhatsApp simulation"), false);
});

// send-resume-email is retired (SIGNUP_RESUME_LINK is a NestJS system email
// effect). It replaces the former "resume email missing configuration returns
// before reserving cooldown" test and its entry in the simulated-success list:
// with or without provider configuration it answers the fixed 410 refusal,
// never a simulated or real delivery, and makes no outbound request.
Deno.test("retired resume email refuses with or without provider configuration and never sends", async () => {
  const body = await source("send-resume-email");
  assertEquals(
    /success:\s*true/.test(body) || /simulation:\s*true/.test(body),
    false,
    "send-resume-email must not report simulation or delivery",
  );
  const loaded = await loadEdgeHandler(
    new URL("../send-resume-email/index.ts", import.meta.url),
    {
      "../_shared/release-contained-serve.ts": new URL(
        "./testing/serve-capture.ts",
        import.meta.url,
      ).href,
    },
  );
  for (const configured of [false, true]) {
    if (configured) configureFormerSendEnvironment();
    else Deno.env.delete("RESEND_API_KEY");
    const outcome = await observeRetired(
      loaded.handler,
      jsonPost(
        "https://edge.test/send-resume-email",
        { email: "resume@brightpath.africa", resume_token: "token-1" },
        { apikey: "anon" },
      ),
    );
    assertRefusedWithoutSend(outcome, "/auth/signup-intents/send-resume");
  }
});
