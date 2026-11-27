import {
  assertEquals,
  assertThrows,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  invoiceEmailIdempotencyKey,
  requireInvoiceEmailOperationId,
} from "./invoice-email-operation.ts";

Deno.test("one invoice-email operation has one stable child delivery key", () => {
  const operationId = "fdf6b819-354a-4782-9790-1306ccf3fdf8";
  const first = invoiceEmailIdempotencyKey(
    "tenant-1",
    "invoice-1",
    operationId,
  );
  const retry = invoiceEmailIdempotencyKey(
    "tenant-1",
    "invoice-1",
    operationId,
  );
  assertEquals(retry, first);
});

Deno.test("a deliberate resend gets a distinct child delivery key", () => {
  const first = invoiceEmailIdempotencyKey(
    "tenant-1",
    "invoice-1",
    "fdf6b819-354a-4782-9790-1306ccf3fdf8",
  );
  const resend = invoiceEmailIdempotencyKey(
    "tenant-1",
    "invoice-1",
    "95cfb5b4-f87e-4e14-ac1e-522679399025",
  );
  assertEquals(first === resend, false);
});

Deno.test("emailing requires a bounded caller operation id", () => {
  assertEquals(
    requireInvoiceEmailOperationId("fdf6b819-354a-4782-9790-1306ccf3fdf8"),
    "fdf6b819-354a-4782-9790-1306ccf3fdf8",
  );
  for (
    const value of [
      undefined,
      null,
      "",
      "short",
      "has:a:separator",
      "x".repeat(129),
    ]
  ) {
    assertThrows(() => requireInvoiceEmailOperationId(value));
  }
});

const handlerSource = await Deno.readTextFile(
  new URL("./index.ts", import.meta.url),
);

Deno.test("handler derives delivery identity from sendOperationId, not recipient", () => {
  assertEquals(
    handlerSource.includes(
      "requireInvoiceEmailOperationId(body.sendOperationId)",
    ),
    true,
  );
  assertEquals(handlerSource.includes("invoiceEmailIdempotencyKey("), true);
  assertEquals(handlerSource.includes("${invoiceId}:${email}"), false);
});
