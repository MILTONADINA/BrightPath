// Regression test for R31-02: process-notifications wrote the WRONG column
// shape into `notifications`, so every insert violated the NOT-NULL/FK
// constraints, and the unchecked result counted each silent failure as
// `processed` (false success).
//
// These cases assert the canonical column contract and the required-field
// gating. They FAIL against the pre-fix behaviour, which produced a row with
// { user_id, title, message, data, is_read } and omitted the NOT-NULL
// `recipient_id` / `subject` / `body`.
//
// Run: deno test supabase/functions/process-notifications/notification-row_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  buildNotificationRow,
  buildReplaySafeNotificationRow,
  type InboundNotification,
  missingRequiredField,
  notificationReplayRowId,
} from "./notification-row.ts";

const valid: InboundNotification = {
  type: "grade_release",
  recipient_id: "11111111-1111-1111-1111-111111111111",
  tenant_id: "22222222-2222-2222-2222-222222222222",
  title: "Grades published",
  message: "Your term grades are now available.",
  data: { assessmentId: "a1" },
};

Deno.test("R31-02: row uses canonical columns (recipient_id/subject/body), not the old drift", () => {
  const row = buildNotificationRow(valid);

  // The NOT-NULL FK column must be present and set from recipient_id.
  assertEquals(row.recipient_id, valid.recipient_id);
  // title -> subject, message -> body, data -> metadata.
  assertEquals(row.subject, valid.title);
  assertEquals(row.body, valid.message);
  assertEquals(row.metadata, valid.data);
  assertEquals(row.type, valid.type);
  assertEquals(row.tenant_id, valid.tenant_id);
  assertEquals(row.channel, "in_app");

  // The pre-fix drift columns must NOT exist on the row.
  const keys = Object.keys(row);
  for (const bad of ["user_id", "title", "message", "data", "is_read"]) {
    assert(
      !keys.includes(bad),
      `row must not contain the non-existent column '${bad}'`,
    );
  }
});

Deno.test("R31-02: channel and metadata default when omitted", () => {
  const row = buildNotificationRow({
    type: "absence",
    recipient_id: "33333333-3333-3333-3333-333333333333",
    title: "Absence recorded",
    message: "A student was marked absent.",
  });
  assertEquals(row.channel, "in_app");
  assertEquals(row.metadata, {});
  assertEquals(row.tenant_id, null);
});

Deno.test("R31-02: missingRequiredField gates the NOT-NULL/FK columns", () => {
  assertEquals(missingRequiredField(valid), null);

  assertEquals(
    missingRequiredField({ ...valid, recipient_id: undefined }),
    "recipient_id",
  );
  assertEquals(missingRequiredField({ ...valid, type: undefined }), "type");
  assertEquals(missingRequiredField({ ...valid, title: null }), "title");
  assertEquals(missingRequiredField({ ...valid, message: null }), "message");
});

Deno.test("INV-CONC-002: one replay item always maps to one UUID primary key", async () => {
  const key = "process-notifications:fixture-replay-key";
  const first = await notificationReplayRowId(key, 0);
  const retry = await notificationReplayRowId(key, 0);
  const sibling = await notificationReplayRowId(key, 1);

  assertEquals(first, retry);
  assert(first !== sibling, "different batch positions must not collide");
  assert(
    /^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
      .test(
        first,
      ),
    "notifications.id requires a valid RFC-variant UUID",
  );

  const row = await buildReplaySafeNotificationRow(valid, key, 0);
  assertEquals(row.id, first);
  assertEquals(row.recipient_id, valid.recipient_id);
});
