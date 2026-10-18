// Regression test for R32-02/04: the MTN-webhook payment-received notification
// wrote { recipient_id: pendingPayment.student_id, title, message } — a
// students.id RECORD PK into a public.users(id) FK, plus non-existent
// title/message columns and missing NOT-NULL subject/body — so every MTN fee
// payment confirmation silently failed to insert. The intermediate repair used
// students.profile_id, but that references public.profiles(id), not public.users.
//
// These cases assert the canonical `notifications` column contract and that the
// recipient is guardians.user_id, never either student identity.
//
// Run: deno test supabase/functions/mtn-webhook/payment-notification_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { buildMtnPaymentNotification } from "./payment-notification.ts";

const GUARDIAN_USER_ID = "11111111-1111-1111-1111-111111111111";
const STUDENT_ID = "99999999-9999-9999-9999-999999999999";
const TENANT_ID = "22222222-2222-2222-2222-222222222222";
const PAYMENT_ID = "33333333-3333-3333-3333-333333333333";

Deno.test("row uses canonical columns and the guardians.user_id recipient", () => {
  const row = buildMtnPaymentNotification(
    GUARDIAN_USER_ID,
    TENANT_ID,
    "1500.00",
    "UGX",
    PAYMENT_ID,
  );

  // recipient_id must be the parent's public.users identity.
  assertEquals(row.recipient_id, GUARDIAN_USER_ID);
  assert(
    row.recipient_id !== STUDENT_ID,
    "recipient_id must never be the students.id record PK",
  );
  assertEquals(row.subject, "Payment Received");
  assert(row.body.includes("MTN"));
  assert(row.body.includes("1500"));
  assert(row.body.includes("UGX"));
  assertEquals(row.type, "payment");
  assertEquals(row.channel, "in_app");
  assertEquals(row.tenant_id, TENANT_ID);
  assertEquals(
    (row.metadata as Record<string, unknown>).payment_id,
    PAYMENT_ID,
  );

  // The pre-fix drift columns must NOT exist on the row.
  const keys = Object.keys(row);
  for (const bad of ["title", "message", "user_id", "student_id"]) {
    assert(
      !keys.includes(bad),
      `row must not contain the non-existent column '${bad}'`,
    );
  }
});
