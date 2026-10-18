// Regression test for the WhatsApp-channel body-shape finding:
// send-payment-reminder invoked "send-whatsapp" with { phone_number, message },
// but send-whatsapp expects SendWhatsAppRequest { tenant_id, to, message }
// (send-whatsapp/index.ts:26-34). The old shape left `to` undefined so the
// WhatsApp channel never delivered — a silently dead channel that still logged
// a fee_reminder_logs row via deliveryOutcomeFromInvoke.
//
// This exercises the REAL body builder — buildChannelInvocation() from
// reminder-dispatch.ts, the function index.ts passes straight to
// supabase.functions.invoke() — so changing the key back to `phone_number`, or
// pointing the channel at the wrong function, turns these tests RED. (The
// previous version re-implemented the body builder and could not fail.)
//
// Run:
//   deno test --no-lock --no-check --allow-all \
//     supabase/functions/send-payment-reminder/whatsapp-body_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

import { buildChannelInvocation } from "./reminder-dispatch.ts";

const TENANT_ID = "tenant-abc";
const PHONE = "+254712345678";
const EMAIL = "parent@example.test";
const MESSAGE = "Fee reminder";

function whatsapp(overrides: Record<string, unknown> = {}) {
  return buildChannelInvocation({
    channel: "whatsapp",
    tenantId: TENANT_ID,
    phone: PHONE,
    email: EMAIL,
    message: MESSAGE,
    ...overrides,
  });
}

Deno.test("whatsapp-body: dispatches to send-whatsapp with { tenant_id, to, message }", () => {
  const invocation = whatsapp();

  assert(invocation.ok);
  assertEquals(invocation.functionName, "send-whatsapp");
  assertEquals(invocation.body, {
    tenant_id: TENANT_ID,
    to: PHONE,
    message: MESSAGE,
  });
});

Deno.test("whatsapp-body: does not use the dead phone_number key", () => {
  const invocation = whatsapp();
  assert(invocation.ok);

  // The consumer keys off `to`; a stray phone_number silently drops delivery.
  assert(
    !("phone_number" in invocation.body),
    "send-whatsapp ignores phone_number — `to` is the recipient field",
  );
  assert("to" in invocation.body);
  assert("tenant_id" in invocation.body);
});

Deno.test("whatsapp-body: a missing phone is a 400, never an empty-recipient send", () => {
  for (const phone of [null, undefined, ""]) {
    const invocation = whatsapp({ phone });
    assertEquals(invocation.ok, false, `phone=${JSON.stringify(phone)}`);
    assert(!invocation.ok);
    assertEquals(invocation.error, "No phone number available");
  }
});

Deno.test("sms: dispatches to send-sms with the phone_number shape it expects", () => {
  const invocation = buildChannelInvocation({
    channel: "sms",
    tenantId: TENANT_ID,
    phone: PHONE,
    email: EMAIL,
    message: MESSAGE,
  });

  assert(invocation.ok);
  assertEquals(invocation.functionName, "send-sms");
  assertEquals(invocation.body, {
    phone_number: PHONE,
    message: MESSAGE,
    tenant_id: TENANT_ID,
  });
});

Deno.test("email: dispatches to send-email with { to, subject, text }", () => {
  const invocation = buildChannelInvocation({
    channel: "email",
    tenantId: TENANT_ID,
    phone: PHONE,
    email: EMAIL,
    message: MESSAGE,
  });

  assert(invocation.ok);
  assertEquals(invocation.functionName, "send-email");
  assertEquals(invocation.body, {
    to: EMAIL,
    subject: "School Fee Reminder",
    text: MESSAGE,
  });
});

Deno.test("email: a missing email is a 400 even when a phone exists", () => {
  const invocation = buildChannelInvocation({
    channel: "email",
    tenantId: TENANT_ID,
    phone: PHONE,
    email: null,
    message: MESSAGE,
  });

  assert(!invocation.ok);
  assertEquals(invocation.error, "No email available");
});

Deno.test("each channel routes to its own downstream function", () => {
  const routes = (["sms", "email", "whatsapp"] as const).map((channel) => {
    const invocation = buildChannelInvocation({
      channel,
      tenantId: TENANT_ID,
      phone: PHONE,
      email: EMAIL,
      message: MESSAGE,
    });
    assert(invocation.ok);
    return invocation.functionName;
  });

  assertEquals(routes, ["send-sms", "send-email", "send-whatsapp"]);
});
