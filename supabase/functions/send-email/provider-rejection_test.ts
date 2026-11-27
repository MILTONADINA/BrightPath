import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  definiteEmailProviderRejection,
  definiteSesRejection,
  emailProviderRejection,
} from "./provider-rejection.ts";

Deno.test("terminal provider rejection is a completed 502", () => {
  assertEquals(definiteEmailProviderRejection("Resend"), {
    status: 502,
    body: { success: false, error: "Resend rejected the email request" },
  });
});

Deno.test("explicit 429 and 5xx rejection are retryable but 4xx is terminal", () => {
  assertEquals(emailProviderRejection("Resend", 429), {
    retryable: true,
    status: 503,
    body: {
      success: false,
      retryable: true,
      error: "Resend rejected the email request",
    },
  });
  assertEquals(emailProviderRejection("SendGrid", 503).retryable, true);
  assertEquals(emailProviderRejection("SendGrid", 400).retryable, false);
});

Deno.test("only a definite SES 4xx response closes the replay", () => {
  assertEquals(
    definiteSesRejection({ $metadata: { httpStatusCode: 403 } }),
    {
      status: 502,
      body: { success: false, error: "AWS SES rejected the email request" },
    },
  );
  assertEquals(
    definiteSesRejection({ $metadata: { httpStatusCode: 503 } }),
    null,
  );
  assertEquals(definiteSesRejection(new Error("socket reset")), null);
});
