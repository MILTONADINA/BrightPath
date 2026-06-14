// Regression test for R32-06: send-whatsapp inserted delivery-tracking rows
// into `notifications` using { user_id, title, message, external_message_id,
// delivery_status, recipient_contact } — none of which exist on that table —
// so every insert failed and the downstream .update().eq("id", null) calls
// were no-ops.
//
// Delivery tracking belongs in `communication_logs`. These cases assert the
// canonical communication_logs column contract and that the pre-fix
// notifications-drift columns are gone. They FAIL against the pre-fix shape.
//
// Run: deno test supabase/functions/send-whatsapp/delivery-log_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { buildWhatsAppLogRow } from "./delivery-log.ts";

const TENANT_ID = "22222222-2222-2222-2222-222222222222";
const USER_ID = "11111111-1111-1111-1111-111111111111";

Deno.test("R32-06: row uses canonical communication_logs columns", () => {
  const row = buildWhatsAppLogRow(
    TENANT_ID,
    USER_ID,
    "254712345678",
    "Hello parent",
    "wa_local_123",
  );

  assertEquals(row.tenant_id, TENANT_ID);
  assertEquals(row.type, "whatsapp");
  // recipient_contact and message are NOT NULL on communication_logs.
  assertEquals(row.recipient_contact, "254712345678");
  assertEquals(row.message, "Hello parent");
  assertEquals(row.recipient_type, "contact");
  assertEquals(row.provider, "whatsapp");
  // The provider message id (our tracking id) maps to provider_message_id.
  assertEquals(row.provider_message_id, "wa_local_123");
  assertEquals(row.status, "pending");

  // The pre-fix notifications-drift columns must NOT exist on the row.
  const keys = Object.keys(row);
  for (
    const bad of [
      "user_id",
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
