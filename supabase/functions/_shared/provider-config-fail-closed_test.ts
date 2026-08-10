import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  PROVIDER_UNAVAILABLE_STATUS,
  unconfiguredDelivery,
} from "./unconfigured-delivery.ts";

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
      "send-resume-email",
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

Deno.test("resume email missing configuration returns before reserving cooldown", async () => {
  const body = await source("send-resume-email");
  const missingAt = body.indexOf("if (!resendApiKey)");
  const reserveAt = body.indexOf("await runReservedResumeDelivery", missingAt);
  const returnAt = body.indexOf("return new Response", missingAt);
  assert(missingAt >= 0 && returnAt > missingAt && returnAt < reserveAt);
});

Deno.test("OTP delivery rejects a simulated acknowledgement defensively", async () => {
  const body = await source("send-email-otp");
  assert(/sendData[\s\S]{0,160}simulation\s*===\s*true/.test(body));
});
