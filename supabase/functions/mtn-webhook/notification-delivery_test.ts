import {
  assert,
  assertEquals,
  assertNotEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { handleMtnWebhook } from "./index.ts";
import { MobileMoneyNotificationTestClient } from "../_shared/mobile-money-notification-test-client.ts";

const IDS = {
  payment: "81000000-0000-4000-8000-000000000001",
  reference: "mtn-regression-reference-unique",
  student: "82000000-0000-4000-8000-000000000002",
  studentProfile: "83000000-0000-4000-8000-000000000003",
  guardian: "84000000-0000-4000-8000-000000000004",
  guardianUser: "85000000-0000-4000-8000-000000000005",
  tenant: "86000000-0000-4000-8000-000000000006",
  invoice: "87000000-0000-4000-8000-000000000007",
};

function client() {
  return new MobileMoneyNotificationTestClient(
    {
      id: IDS.payment,
      payment_reference: IDS.reference,
      status: "pending",
      amount: 1842.75,
      student_id: IDS.student,
      guardian_id: IDS.guardian,
      tenant_id: IDS.tenant,
      invoice_id: IDS.invoice,
      metadata: { regression_tag: "mtn-row-content-v1" },
    },
    IDS.guardianUser,
    IDS.studentProfile,
  );
}

function request(status = "SUCCESSFUL") {
  return new Request("https://example.test/mtn-webhook", {
    method: "POST",
    headers: { authorization: "Bearer mtn-test-secret" },
    body: JSON.stringify({
      referenceId: IDS.reference,
      status,
      amount: "1842.75",
      financialTransactionId: "mtn-provider-receipt-tagged",
    }),
  });
}

const deps = (supabase: MobileMoneyNotificationTestClient) => ({
  supabase,
  webhookSecret: "mtn-test-secret",
});

Deno.test("MTN persists one canonical notification for the guardian user", async () => {
  const db = client();
  const response = await handleMtnWebhook(request(), deps(db));

  assertEquals(response.status, 200);
  assertEquals(db.notifications.length, 1);
  const [row] = db.notifications;
  assertEquals(row.recipient_id, IDS.guardianUser);
  assertNotEquals(row.recipient_id, IDS.student);
  assertNotEquals(row.recipient_id, IDS.studentProfile);
  assertEquals(row.tenant_id, IDS.tenant);
  assertEquals(row.subject, "Payment Received");
  assertEquals(
    row.body,
    "MTN Mobile Money payment of 1842.75 received successfully.",
  );
  assertEquals(row.type, "payment");
  assertEquals(row.channel, "in_app");
  assertEquals(row.status, "pending");
  assertEquals(row.metadata, {
    payment_id: IDS.payment,
    provider: "mtn",
  });
  assertEquals(Object.keys(row).sort(), [
    "body",
    "channel",
    "id",
    "metadata",
    "recipient_id",
    "status",
    "subject",
    "tenant_id",
    "type",
  ]);
  assert(typeof row.id === "string" && row.id !== IDS.payment);
});

Deno.test("MTN duplicate delivery does not double-insert", async () => {
  const db = client();
  assertEquals((await handleMtnWebhook(request(), deps(db))).status, 200);
  assertEquals((await handleMtnWebhook(request(), deps(db))).status, 200);

  assertEquals(db.notifications.length, 1);
  assertEquals(db.notificationInsertAttempts, 2);
  assertEquals(db.rpcCalls.length, 1);
  assertEquals(db.notifications[0].recipient_id, IDS.guardianUser);
});

Deno.test("MTN transient notification failure is not acknowledged and recovers on retry", async () => {
  const db = client();
  db.notificationInsertError = {
    code: "08006",
    message: "tagged transient connection failure",
  };

  const failed = await handleMtnWebhook(request(), deps(db));
  assertEquals(failed.status, 503);
  assertEquals(db.notifications.length, 0);

  db.notificationInsertError = null;
  const recovered = await handleMtnWebhook(request(), deps(db));
  assertEquals(recovered.status, 200);
  assertEquals(db.notifications.length, 1);
  assertEquals(db.notifications[0].recipient_id, IDS.guardianUser);
  assertEquals(db.rpcCalls.length, 1);
});

Deno.test("MTN permanent notification failure is terminal, not an endless 500", async () => {
  const db = client();
  db.notificationInsertError = {
    code: "23503",
    message: "tagged permanent recipient FK failure",
  };

  const response = await handleMtnWebhook(request(), deps(db));
  assertEquals(response.status, 422);
  assertEquals(db.notifications.length, 0);
  assertEquals(db.notificationInsertAttempts, 1);
});

Deno.test("MTN unrelated non-terminal event passes through untouched", async () => {
  const db = client();
  const response = await handleMtnWebhook(request("PENDING"), deps(db));

  assertEquals(response.status, 200);
  assertEquals(db.payment.status, "pending");
  assertEquals(db.notifications.length, 0);
  assertEquals(db.notificationInsertAttempts, 0);
  assertEquals(db.rpcCalls.length, 0);
});
