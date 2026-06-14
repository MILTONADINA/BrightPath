// Regression test for R32-07: whatsapp-webhook stored inbound messages in
// `notifications` using { title, message, external_message_id,
// recipient_contact, delivery_status } and OMITTED the NOT-NULL recipient_id —
// none of those columns exist on notifications and an inbound phone has no
// public_users identity — so every incoming WhatsApp message silently failed
// to persist.
//
// Inbound provider messages belong in `communication_logs` (nullable
// recipient_id, NOT-NULL recipient_contact = the sender phone). These cases
// assert the canonical column contract; they FAIL against the pre-fix shape.
//
// Run: deno test supabase/functions/whatsapp-webhook/incoming-log_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { buildIncomingLogRow } from "./incoming-log.ts";

const TENANT_ID = "22222222-2222-2222-2222-222222222222";

Deno.test("R32-07: inbound row uses canonical communication_logs columns", () => {
  const row = buildIncomingLogRow(
    TENANT_ID,
    "254799999999",
    "Hi, is the bus late?",
    "wamid.ABC",
    "text",
  );

  assertEquals(row.tenant_id, TENANT_ID);
  assertEquals(row.type, "whatsapp_incoming");
  // recipient_contact (the sender phone) and message are NOT NULL.
  assertEquals(row.recipient_contact, "254799999999");
  assertEquals(row.message, "Hi, is the bus late?");
  assertEquals(row.recipient_type, "inbound");
  assertEquals(row.provider, "whatsapp");
  assertEquals(row.provider_message_id, "wamid.ABC");
  assertEquals(row.status, "delivered");

  // The pre-fix notifications-drift columns must NOT exist on the row.
  const keys = Object.keys(row);
  for (
    const bad of [
      "title",
      "external_message_id",
      "delivery_status",
      "channel",
      "recipient_id",
      "body",
    ]
  ) {
    assert(
      !keys.includes(bad),
      `row must not contain the column '${bad}'`,
    );
  }
});

Deno.test("R32-07: a null tenant (unmatched phone) is preserved, not dropped", () => {
  const row = buildIncomingLogRow(
    null,
    "254700000000",
    "msg",
    "wamid.X",
    "text",
  );
  assertEquals(row.tenant_id, null);
  assertEquals(row.recipient_contact, "254700000000");
});
