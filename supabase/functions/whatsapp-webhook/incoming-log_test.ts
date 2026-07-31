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
  assertMatch,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { classifyInboundInsert } from "./incoming-persistence.ts";
import { buildIncomingLogRow } from "./incoming-log.ts";

const TENANT_ID = "22222222-2222-2222-2222-222222222222";

Deno.test("R32-07: inbound row uses canonical communication_logs columns", async () => {
  const row = await buildIncomingLogRow(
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

Deno.test("R32-07: a resolved tenant is required (NOT NULL) and stored verbatim", async () => {
  // communication_logs.tenant_id is NOT NULL (20260324000001), so the caller
  // must resolve a real tenant before building the row; unmatched numbers are
  // handled upstream with a 5xx retry, never passed here as null.
  const row = await buildIncomingLogRow(
    TENANT_ID,
    "254700000000",
    "[image message]",
    "wamid.X",
    "image",
  );
  assertEquals(row.tenant_id, TENANT_ID);
  assertEquals(row.recipient_contact, "254700000000");
  // Non-text payloads carry their type marker as the message body + metadata.
  assertEquals(row.message, "[image message]");
  assertEquals(row.metadata, { from: "254700000000", message_type: "image" });
});

Deno.test("R97-36: concurrent same-tenant WAMID claims one valid UUID", async () => {
  const [first, second] = await Promise.all([
    buildIncomingLogRow(
      TENANT_ID,
      "254700000001",
      "Same message",
      "wamid.concurrent",
      "text",
    ),
    buildIncomingLogRow(
      TENANT_ID,
      "254700000001",
      "Same message",
      "wamid.concurrent",
      "text",
    ),
  ]);

  assert(typeof first.id === "string", "inbound row must claim an explicit id");
  assertMatch(
    first.id,
    /^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
  );
  assertEquals(second.id, first.id);

  const claimedIds = new Set<string>();
  const simulateInsert = async (id: string) => {
    await Promise.resolve();
    if (claimedIds.has(id)) {
      return classifyInboundInsert({ code: "23505" });
    }
    claimedIds.add(id);
    return classifyInboundInsert(null);
  };
  const dispositions = await Promise.all([
    simulateInsert(first.id),
    simulateInsert(second.id),
  ]);

  assertEquals(dispositions.sort(), ["replay", "stored"]);
  assertEquals(claimedIds.size, 1);
});
