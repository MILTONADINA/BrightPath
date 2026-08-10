import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import { classifyInvoiceEmailDelivery } from "./email-delivery-result.ts";

const FAILED_RESPONSE = {
  status: 502,
  body: { success: false, error: "Failed to send invoice email" },
} as const;

Deno.test("R97-42: nested send-email invocation error returns failure", () => {
  assertEquals(
    classifyInvoiceEmailDelivery({
      data: null,
      error: { message: "send-email returned non-2xx" },
    }),
    FAILED_RESPONSE,
  );
});

Deno.test("R97-42: nested success false returns failure", () => {
  assertEquals(
    classifyInvoiceEmailDelivery({
      data: { success: false, error: "provider unavailable" },
      error: null,
    }),
    FAILED_RESPONSE,
  );
});

Deno.test("simulated nested email is not invoice delivery", () => {
  assertEquals(
    classifyInvoiceEmailDelivery({
      data: { success: true, simulation: true },
      error: null,
    }),
    FAILED_RESPONSE,
  );
});

Deno.test("R97-42: only explicit nested success confirms delivery", () => {
  assertEquals(
    classifyInvoiceEmailDelivery({
      data: { success: true, id: "email-id" },
      error: null,
    }),
    {
      status: 200,
      body: { success: true, message: "Invoice sent to email" },
    },
  );
});
