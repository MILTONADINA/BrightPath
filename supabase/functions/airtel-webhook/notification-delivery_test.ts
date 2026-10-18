import {
  assert,
  assertEquals,
  assertNotEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { handleAirtelWebhook } from "./index.ts";
import { MobileMoneyNotificationTestClient } from "../_shared/mobile-money-notification-test-client.ts";

const IDS = {
  payment: "10000000-0000-4000-8000-000000000001",
  reference: "airtel-regression-reference-unique",
  student: "20000000-0000-4000-8000-000000000002",
  studentProfile: "30000000-0000-4000-8000-000000000003",
  guardian: "40000000-0000-4000-8000-000000000004",
  guardianUser: "50000000-0000-4000-8000-000000000005",
  tenant: "60000000-0000-4000-8000-000000000006",
  invoice: "70000000-0000-4000-8000-000000000007",
};

function client(studentProfileId: string | null = null) {
  return new MobileMoneyNotificationTestClient(
    {
      id: IDS.payment,
      payment_reference: IDS.reference,
      status: "pending",
      payment_method: "airtel",
      amount: "731.25",
      currency: "KES",
      student_id: IDS.student,
      // The canonical backend MoMo initiator currently leaves guardian_id null,
      // so exercise the tenant-scoped student_guardians fallback used in prod.
      guardian_id: null,
      processed_by: null,
      tenant_id: IDS.tenant,
      invoice_id: IDS.invoice,
      metadata: { regression_tag: "airtel-row-content-v1" },
    },
    IDS.guardianUser,
    studentProfileId,
  );
}

function request(status = "SUCCESS", amount = 731.25) {
  return new Request("https://example.test/airtel-webhook", {
    method: "POST",
    headers: { authorization: "Bearer airtel-test-secret" },
    body: JSON.stringify({
      transaction: {
        id: IDS.reference,
        status,
        amount,
        airtel_money_id: "airtel-provider-receipt-tagged",
      },
    }),
  });
}

const deps = (supabase: MobileMoneyNotificationTestClient) => ({
  supabase,
  webhookSecret: "airtel-test-secret",
});

Deno.test("Airtel persists one canonical notification for the guardian user", async () => {
  const db = client();
  const response = await handleAirtelWebhook(request(), deps(db));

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
    "Airtel Money payment of KES 731.25 received successfully.",
  );
  assertEquals(row.type, "payment");
  assertEquals(row.channel, "in_app");
  assertEquals(row.status, "pending");
  assertEquals(row.metadata, {
    payment_id: IDS.payment,
    provider: "airtel",
    currency: "KES",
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

Deno.test("Airtel resolves an owner subscription through its exact global correlation", async () => {
  const db = client();
  const subscriptionId = "80000000-0000-4000-8000-000000000008";
  db.subscriptionPayment = {
    id: subscriptionId,
    payment_reference: IDS.reference,
    payment_method: "airtel_money",
    status: "pending",
    amount: "731.25",
    currency: "KES",
    invoice_id: IDS.invoice,
    tenant_id: IDS.tenant,
  };
  db.correlationRows = [{
    key: `provider-correlation:airtel:${IDS.reference}`,
    tenant_id: IDS.tenant,
    response: {
      __providerCorrelation: true,
      provider: "airtel",
      tenantId: IDS.tenant,
      paymentTable: "subscription_payments",
      paymentId: subscriptionId,
    },
  }];

  const response = await handleAirtelWebhook(request(), deps(db));

  assertEquals(response.status, 200);
  assertEquals(await response.json(), { success: true });
  assertEquals(db.rpcCalls.length, 1);
  assertEquals(db.rpcCalls[0].args.kind, "subscription");
  assertEquals(db.rpcCalls[0].args.payment_id, subscriptionId);
  assertEquals(db.rpcCalls[0].args.tenant_id, IDS.tenant);
  assertEquals(db.rpcCalls[0].args.provider_reference, IDS.reference);
  assertEquals(db.notifications.length, 0);
});

Deno.test("Airtel rejects a correlation whose global row and payload tenants disagree", async () => {
  const db = client();
  const airtel = db.correlationRows.find((row) =>
    row.key === `provider-correlation:airtel:${IDS.reference}`
  )!;
  airtel.tenant_id = "wrong-tenant";

  const response = await handleAirtelWebhook(request(), deps(db));

  assertEquals(response.status, 503);
  assertEquals(db.payment.status, "pending");
  assertEquals(db.rpcCalls.length, 0);
  assertEquals(db.notifications.length, 0);
});

Deno.test("Airtel rejects a correlation response with an unreviewed extra field", async () => {
  const db = client();
  const airtel = db.correlationRows.find((row) =>
    row.key === `provider-correlation:airtel:${IDS.reference}`
  )!;
  (airtel.response as Record<string, unknown>).unexpected = true;

  const response = await handleAirtelWebhook(request(), deps(db));

  assertEquals(response.status, 503);
  assertEquals(db.payment.status, "pending");
  assertEquals(db.rpcCalls.length, 0);
  assertEquals(db.notifications.length, 0);
});

Deno.test("an adult student payer receives the receipt without a guardian link", async () => {
  const db = client(IDS.studentProfile);
  db.payment.guardian_id = null;
  db.payment.processed_by = null;

  const response = await handleAirtelWebhook(request(), deps(db));

  assertEquals(response.status, 200);
  assertEquals(db.notifications.length, 1);
  assertEquals(db.notifications[0].recipient_id, IDS.studentProfile);
});

Deno.test("Airtel cannot resolve a same-reference payment owned by another provider", async () => {
  const db = client();
  db.payment.payment_method = "mtn";

  const response = await handleAirtelWebhook(request("FAILED"), deps(db));

  assertEquals(response.status, 200);
  assertEquals(db.payment.status, "pending");
  assertEquals(db.rpcCalls.length, 0);
  assertEquals(db.notifications.length, 0);
});

Deno.test("Airtel captured success never ACKs a same-reference foreign-provider row", async () => {
  const db = client();
  db.payment.payment_method = "mtn";

  for (let delivery = 0; delivery < 2; delivery += 1) {
    const response = await handleAirtelWebhook(request("SUCCESS"), deps(db));
    assertEquals(response.status, 500);
  }
  assertEquals(db.payment.status, "pending");
  assertEquals(db.rpcCalls.length, 0);
  assertEquals(db.notifications.length, 0);
});

Deno.test("Airtel duplicate delivery does not double-insert", async () => {
  const db = client();
  assertEquals((await handleAirtelWebhook(request(), deps(db))).status, 200);
  assertEquals((await handleAirtelWebhook(request(), deps(db))).status, 200);

  assertEquals(db.notifications.length, 1);
  assertEquals(db.notificationInsertAttempts, 2);
  assertEquals(db.rpcCalls.length, 2);
  assertEquals(db.notifications[0].recipient_id, IDS.guardianUser);
});

Deno.test("Airtel mismatch quarantine never emits a success receipt on redelivery", async () => {
  const db = client();
  assertEquals(
    (await handleAirtelWebhook(request("SUCCESS", 731.26), deps(db))).status,
    200,
  );
  assertEquals(db.notifications.length, 0);
  assertEquals(db.payment.invoice_id, null);
  assertEquals(db.payment.metadata.needs_review, true);

  assertEquals(
    (await handleAirtelWebhook(request("SUCCESS", 731.26), deps(db))).status,
    200,
  );
  assertEquals(db.notifications.length, 0);
});

Deno.test("Airtel transient notification failure is not acknowledged and recovers on retry", async () => {
  const db = client();
  db.notificationInsertError = {
    code: "08006",
    message: "tagged transient connection failure",
  };

  const failed = await handleAirtelWebhook(request(), deps(db));
  assertEquals(failed.status, 503);
  assertEquals(db.notifications.length, 0);

  db.notificationInsertError = null;
  const recovered = await handleAirtelWebhook(request(), deps(db));
  assertEquals(recovered.status, 200);
  assertEquals(db.notifications.length, 1);
  assertEquals(db.notifications[0].recipient_id, IDS.guardianUser);
  assertEquals(db.rpcCalls.length, 2);
});

Deno.test("Airtel permanent notification failure is terminal, not an endless 500", async () => {
  const db = client();
  db.notificationInsertError = {
    code: "23503",
    message: "tagged permanent recipient FK failure",
  };

  const response = await handleAirtelWebhook(request(), deps(db));
  assertEquals(response.status, 422);
  assertEquals(db.notifications.length, 0);
  assertEquals(db.notificationInsertAttempts, 1);
});

Deno.test("Airtel unrelated non-terminal event passes through untouched", async () => {
  const db = client();
  const response = await handleAirtelWebhook(request("TIP"), deps(db));

  assertEquals(response.status, 200);
  assertEquals(db.payment.status, "pending");
  assertEquals(db.notifications.length, 0);
  assertEquals(db.notificationInsertAttempts, 0);
  assertEquals(db.rpcCalls.length, 0);
});

Deno.test("Airtel never ACKs a superficial completed row without canonical proof", async () => {
  const db = client();
  db.payment.status = "completed";
  db.feeSettlementResult = "unchanged";

  const response = await handleAirtelWebhook(request(), deps(db));

  assertEquals(response.status, 500);
  assertEquals(db.notifications.length, 0);
  assertEquals(db.rpcCalls.length, 1);
});
