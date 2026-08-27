import {
  assert,
  assertEquals,
  assertNotEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { handleMtnWebhook } from "./index.ts";
import { MobileMoneyNotificationTestClient } from "../_shared/mobile-money-notification-test-client.ts";
import type { DecimalMoneyString } from "../_shared/exact-money.ts";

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

function client(studentProfileId: string | null = null) {
  return new MobileMoneyNotificationTestClient(
    {
      id: IDS.payment,
      payment_reference: IDS.reference,
      status: "pending",
      payment_method: "mtn",
      amount: "1842.75",
      currency: "UGX",
      student_id: IDS.student,
      guardian_id: IDS.guardian,
      processed_by: null,
      tenant_id: IDS.tenant,
      invoice_id: IDS.invoice,
      metadata: { regression_tag: "mtn-row-content-v1" },
    },
    IDS.guardianUser,
    studentProfileId,
  );
}

function request(
  status = "SUCCESSFUL",
  amount = "1842.75",
  method = "POST",
) {
  return new Request("https://example.test/mtn-webhook", {
    method,
    body: JSON.stringify({
      referenceId: IDS.reference,
      status,
      amount,
      currency: "UGX",
      financialTransactionId: "mtn-provider-receipt-tagged",
    }),
  });
}

const deps = (
  supabase: MobileMoneyNotificationTestClient,
  status = "SUCCESSFUL",
  amount: DecimalMoneyString = "1842.75",
) => ({
  supabase,
  verifyProviderStatus: () =>
    Promise.resolve({
      referenceId: IDS.reference,
      status,
      amount,
      currency: "UGX",
      financialTransactionId: "mtn-provider-receipt-tagged",
    }),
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
    "MTN Mobile Money payment of UGX 1842.75 received successfully.",
  );
  assertEquals(row.type, "payment");
  assertEquals(row.channel, "in_app");
  assertEquals(row.status, "pending");
  assertEquals(row.metadata, {
    payment_id: IDS.payment,
    provider: "mtn",
    currency: "UGX",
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

Deno.test("MTN accepts PUT without a made-up callback secret and trusts only provider re-query state", async () => {
  const db = client();
  const response = await handleMtnWebhook(
    request("FAILED", "1.00", "PUT"),
    deps(db, "SUCCESSFUL", "1842.75"),
  );

  assertEquals(response.status, 200);
  assertEquals(db.payment.status, "completed");
  assertEquals(db.notifications.length, 1);
});

Deno.test("an MTN student payer without a guardian receives the exact receipt", async () => {
  const db = client(IDS.studentProfile);
  db.payment.guardian_id = null;
  db.payment.processed_by = null;

  const response = await handleMtnWebhook(request(), deps(db));

  assertEquals(response.status, 200);
  assertEquals(db.notifications.length, 1);
  assertEquals(db.notifications[0].recipient_id, IDS.studentProfile);
});

Deno.test("MTN leaves payment pending when authoritative verification is unavailable", async () => {
  const db = client();
  const response = await handleMtnWebhook(request(), {
    supabase: db,
    verifyProviderStatus: () =>
      Promise.reject(
        new Error("tagged provider status outage"),
      ),
  });

  assertEquals(response.status, 503);
  assertEquals(db.payment.status, "pending");
  assertEquals(db.notifications.length, 0);
  assertEquals(db.rpcCalls.length, 0);
});

Deno.test("MTN rejects callback provenance whose globally reserved tenant disagrees", async () => {
  const db = client();
  const readRows = db.rows.bind(db);
  db.rows = (table: string) =>
    table === "idempotency_keys"
      ? [{
        key: `provider-correlation:mtn:${IDS.reference}`,
        tenant_id: "different-tenant",
        response: {
          __providerCorrelation: true,
          provider: "mtn",
          tenantId: IDS.tenant,
          paymentTable: "payments",
          paymentId: IDS.payment,
        },
      }]
      : readRows(table);

  const response = await handleMtnWebhook(request(), deps(db));

  assertEquals(response.status, 503);
  assertEquals(db.payment.status, "pending");
  assertEquals(db.rpcCalls.length, 0);
  assertEquals(db.notifications.length, 0);
});

Deno.test("MTN captured success never ACKs a correlated foreign-provider row", async () => {
  const db = client();
  db.payment.payment_method = "airtel";

  for (let delivery = 0; delivery < 2; delivery += 1) {
    const response = await handleMtnWebhook(request(), deps(db));
    assertEquals(response.status, 500);
  }
  assertEquals(db.payment.status, "pending");
  assertEquals(db.rpcCalls.length, 0);
  assertEquals(db.notifications.length, 0);
});

Deno.test("MTN duplicate delivery does not double-insert", async () => {
  const db = client();
  assertEquals((await handleMtnWebhook(request(), deps(db))).status, 200);
  assertEquals((await handleMtnWebhook(request(), deps(db))).status, 200);

  assertEquals(db.notifications.length, 1);
  assertEquals(db.notificationInsertAttempts, 2);
  assertEquals(db.rpcCalls.length, 2);
  assertEquals(db.notifications[0].recipient_id, IDS.guardianUser);
});

Deno.test("amount-mismatch quarantine never emits a false success receipt", async () => {
  const db = client();
  assertEquals(
    (await handleMtnWebhook(
      request("SUCCESSFUL", "9999.00"),
      deps(db, "SUCCESSFUL", "9999.00"),
    )).status,
    200,
  );
  assertEquals(db.payment.status, "completed");
  assertEquals(db.payment.invoice_id, null);
  assertEquals(db.payment.metadata.needs_review, true);
  assertEquals(db.notifications.length, 0);

  assertEquals(
    (await handleMtnWebhook(
      request("SUCCESSFUL", "9999.00"),
      deps(db, "SUCCESSFUL", "9999.00"),
    )).status,
    200,
  );
  assertEquals(db.notifications.length, 0);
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
  assertEquals(db.rpcCalls.length, 2);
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
  const response = await handleMtnWebhook(
    request("PENDING"),
    deps(db, "PENDING"),
  );

  assertEquals(response.status, 200);
  assertEquals(db.payment.status, "pending");
  assertEquals(db.notifications.length, 0);
  assertEquals(db.notificationInsertAttempts, 0);
  assertEquals(db.rpcCalls.length, 0);
});

Deno.test("MTN never ACKs a superficial completed row without canonical proof", async () => {
  const db = client();
  db.payment.status = "completed";
  db.feeSettlementResult = "unchanged";

  const response = await handleMtnWebhook(request(), deps(db));

  assertEquals(response.status, 500);
  assertEquals(db.notifications.length, 0);
  assertEquals(db.rpcCalls.length, 1);
});
