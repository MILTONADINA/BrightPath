import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

async function source(name: string): Promise<string> {
  return await Deno.readTextFile(
    new URL(`../${name}/index.ts`, import.meta.url),
  );
}

Deno.test("all subscription mobile-money providers reserve before their collection effect", async () => {
  const cases = [
    {
      name: "initiate-mpesa-payment",
      providerEffect: "/mpesa/stkpush/v1/processrequest",
      method: 'paymentMethod: "mpesa"',
      currency: 'currency: "KES"',
    },
    {
      name: "initiate-airtel-payment",
      providerEffect: "/merchant/v1/payments/",
      method: 'paymentMethod: "airtel_money"',
      currency: 'currency: "KES"',
    },
    {
      name: "initiate-mtn-payment",
      providerEffect: "sendMtnRequestToPay(fetch",
      method: 'paymentMethod: "mtn_mobile_money"',
      currency: 'currency: "UGX"',
    },
  ];

  assertEquals(cases.length, 3);
  for (const testCase of cases) {
    const body = await source(testCase.name);
    const reserveAt = body.indexOf("reserveSubscriptionCollection({");
    const effectAt = body.indexOf(testCase.providerEffect, reserveAt);
    assert(reserveAt >= 0, `${testCase.name} must reserve a pending row`);
    assert(
      effectAt > reserveAt,
      `${testCase.name} must reserve before provider dispatch`,
    );
    assertEquals(body.includes(testCase.method), true);
    assertEquals(body.includes(testCase.currency), true);
    assertEquals(body.includes('.eq("tenant_id", userTenantId)'), true);
    assertEquals(body.includes('.eq("invoice_id", invoice_id)'), true);
    assertEquals(body.includes('.eq("status", "pending")'), true);
    assertEquals(body.includes("readReservation: () =>"), true);
    assertEquals(body.includes('.eq("payment_reference",'), true);
    assertEquals(body.includes(".limit(2)"), true);
    assertEquals(body.includes('.gte("created_at"'), false);
  }
});

Deno.test("missing provider configuration returns before taking a durable slot", async () => {
  const cases = [
    ["initiate-mpesa-payment", "if (!consumerKey || !consumerSecret"],
    ["initiate-airtel-payment", "if (!clientId || !clientSecret)"],
    ["initiate-mtn-payment", "if (!providerConfig)"],
  ] as const;

  for (const [name, configGuard] of cases) {
    const body = await source(name);
    const guardAt = body.indexOf(configGuard);
    const reserveAt = body.indexOf("reserveSubscriptionCollection({");
    assert(guardAt >= 0 && reserveAt > guardAt);
  }
});

Deno.test("ambiguous provider responses retain the reservation while definite failures retire it", async () => {
  const mpesa = await source("initiate-mpesa-payment");
  const airtel = await source("initiate-airtel-payment");
  const mtn = await source("initiate-mtn-payment");

  assertEquals(mpesa.includes("retireDefiniteFailure"), true);
  assertEquals(airtel.includes("retireDefiniteFailure"), true);
  assertEquals(mtn.includes("retireDefiniteFailure"), true);
  assertEquals(mtn.includes("!error.collectionMayExist"), true);
  assertEquals(
    mtn.indexOf("!error.collectionMayExist") <
      mtn.indexOf('retireDefiniteFailure("MTN pre-collection request failed")'),
    true,
  );
  assertEquals(
    mpesa.includes('retireDefiniteFailure("M-Pesa STK request was rejected")'),
    true,
  );
  assertEquals(
    airtel.includes(
      'retireDefiniteFailure("Airtel collection request was rejected")',
    ),
    true,
  );
});

Deno.test("M-Pesa hands the exact reserved row to the provider callback reference", async () => {
  const body = await source("initiate-mpesa-payment");
  const reservationAt = body.indexOf("const localReference");
  const handoffAt = body.indexOf(
    ".update({ payment_reference: stkData.CheckoutRequestID })",
  );
  const exactIdAt = body.indexOf('.eq("id", reservedPayment.id)', handoffAt);
  const oldReferenceAt = body.indexOf(
    '.eq("payment_reference", localReference)',
    handoffAt,
  );

  assert(reservationAt >= 0 && handoffAt > reservationAt);
  assert(exactIdAt > handoffAt);
  assert(oldReferenceAt > exactIdAt);
});
