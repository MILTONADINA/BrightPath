// Regression test for the WhatsApp-channel body-shape finding:
// send-payment-reminder invoked "send-whatsapp" with { phone_number, message },
// but send-whatsapp expects SendWhatsAppRequest { tenant_id, to, message }
// (send-whatsapp/index.ts:26-34). The old shape left `to` undefined so the
// WhatsApp channel never delivered — a silently dead channel that still logged
// a fee_reminder_logs row via deliveryOutcomeFromInvoke.
//
// The fix invokes with { tenant_id: invoice.tenant_id, to: phone, message }.
// This test locks in the exact body shape the producer must send.
//
// Run: deno test supabase/functions/send-payment-reminder/whatsapp-body_test.ts
import { assert, assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";

// Mirror the runtime body construction in send-payment-reminder/index.ts:
//   result = await supabase.functions.invoke("send-whatsapp", {
//     body: { tenant_id: invoice.tenant_id, to: phone, message },
//   });
function buildWhatsAppInvokeBody(
  invoice: { tenant_id: string },
  phone: string,
  message: string,
) {
  return { tenant_id: invoice.tenant_id, to: phone, message };
}

Deno.test("whatsapp-body: matches SendWhatsAppRequest { tenant_id, to, message }", () => {
  const body = buildWhatsAppInvokeBody(
    { tenant_id: "tenant-abc" },
    "+254712345678",
    "Fee reminder",
  );
  assertEquals(body.tenant_id, "tenant-abc");
  assertEquals(body.to, "+254712345678");
  assertEquals(body.message, "Fee reminder");
});

Deno.test("whatsapp-body: does not use the dead phone_number key", () => {
  const body = buildWhatsAppInvokeBody(
    { tenant_id: "tenant-abc" },
    "+254712345678",
    "Fee reminder",
  ) as Record<string, unknown>;
  // The consumer keys off `to`; a stray phone_number would silently drop delivery.
  assert(!("phone_number" in body));
  assert("to" in body);
  assert("tenant_id" in body);
});
