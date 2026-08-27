import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  activeStripeChargeRefundSnapshot,
  applyStripeFinancialEffect,
  MAX_STRIPE_REFUND_PAGES,
  MAX_STRIPE_REFUNDS,
  processStripeFinancialLifecycleEvent as productionLifecycleEvent,
  type StripeLifecycleGateway,
} from "./stripe-financial-lifecycle.ts";

function processStripeFinancialLifecycleEvent(
  db: Parameters<typeof productionLifecycleEvent>[0],
  gateway: Parameters<typeof productionLifecycleEvent>[1],
  event: Omit<Parameters<typeof productionLifecycleEvent>[2], "livemode"> & {
    livemode?: boolean;
  },
  effectClient?: Parameters<typeof productionLifecycleEvent>[3],
  source: "platform" | "tenant" = "tenant",
) {
  return productionLifecycleEvent(
    db,
    gateway,
    { ...event, livemode: event.livemode ?? true },
    effectClient,
    source,
  );
}

Deno.test("Stripe refund pages reject unknown states and overlapping identities", async () => {
  for (const status of [undefined, null, "", "mystery"]) {
    await assertRejects(
      () =>
        activeStripeChargeRefundSnapshot(
          {
            listChargeRefunds: () =>
              Promise.resolve({
                data: [{ id: "re_bad", amount: 100, currency: "kes", status }],
                hasMore: false,
              }),
            retrieveCharge: () => Promise.resolve({}),
          },
          "ch_bad",
          "kes",
        ),
      Error,
      "invalid provider status",
    );
  }

  let page = 0;
  await assertRejects(
    () =>
      activeStripeChargeRefundSnapshot(
        {
          listChargeRefunds: () => {
            page += 1;
            return Promise.resolve({
              data: [{
                id: page === 1 ? "re_duplicate" : "re_duplicate",
                amount: 100,
                currency: "kes",
                status: "succeeded",
              }],
              hasMore: page === 1,
            });
          },
          retrieveCharge: () => Promise.resolve({}),
        },
        "ch_duplicate",
        "kes",
      ),
    Error,
    "identity repeated",
  );
});

Deno.test("Stripe refund histories stop at request-independent page and identity ceilings", async () => {
  let pageCalls = 0;
  await assertRejects(
    () =>
      activeStripeChargeRefundSnapshot(
        {
          listChargeRefunds: () => {
            pageCalls += 1;
            return Promise.resolve({
              data: [{
                id: `re_page_${pageCalls}`,
                amount: 1,
                currency: "kes",
                status: "succeeded",
              }],
              hasMore: true,
            });
          },
          retrieveCharge: () => Promise.resolve({}),
        },
        "ch_page_ceiling",
        "kes",
      ),
    Error,
    "page ceiling exceeded",
  );
  assertEquals(pageCalls, MAX_STRIPE_REFUND_PAGES + 1);

  const tooMany = Array.from(
    { length: MAX_STRIPE_REFUNDS + 1 },
    (_, index) => ({
      id: `re_identity_${index}`,
      amount: 1,
      currency: "kes",
      status: "succeeded",
    }),
  );
  await assertRejects(
    () =>
      activeStripeChargeRefundSnapshot(
        {
          listChargeRefunds: () =>
            Promise.resolve({ data: tooMany, hasMore: false }),
          retrieveCharge: () => Promise.resolve({}),
        },
        "ch_identity_ceiling",
        "kes",
      ),
    Error,
    "identity ceiling exceeded",
  );
});

Deno.test("pinned Stripe refund and dispute statuses are exhaustive", async () => {
  const fake = lifecycleHarness();
  for (
    const status of [
      "pending",
      "requires_action",
      "succeeded",
    ]
  ) {
    assertEquals(
      await processStripeFinancialLifecycleEvent(fake.db, fake.gateway, {
        id: `evt_refund_${status}`,
        type: "charge.refund.updated",
        data: { object: { id: `re_${status}`, status } },
      }),
      "handled-no-effect",
    );
  }

  for (
    const status of [
      "lost",
      "needs_response",
      "under_review",
      "warning_closed",
      "warning_needs_response",
      "warning_under_review",
      "won",
    ]
  ) {
    const disputeFake = lifecycleHarness();
    assertEquals(
      await processStripeFinancialLifecycleEvent(
        disputeFake.db,
        disputeFake.gateway,
        {
          id: `evt_dispute_${status}`,
          type: "charge.dispute.updated",
          data: {
            object: {
              id: `dp_${status}`,
              amount: 100,
              currency: "kes",
              status,
              charge: "ch_lifecycle_137",
              payment_intent: "pi_lifecycle_137",
            },
          },
        },
      ),
      "handled-applied",
    );
  }
  for (const status of [undefined, null, "", "mystery", "prevented"]) {
    const disputeFake = lifecycleHarness();
    await assertRejects(
      () =>
        processStripeFinancialLifecycleEvent(
          disputeFake.db,
          disputeFake.gateway,
          {
            id: "evt_dispute_bad",
            type: "charge.dispute.updated",
            data: {
              object: {
                id: "dp_bad",
                amount: 100,
                currency: "kes",
                status,
                charge: "ch_lifecycle_137",
                payment_intent: "pi_lifecycle_137",
              },
            },
          },
        ),
      Error,
      "invalid provider status",
    );
  }
});

const validEffectResponse = () => ({
  outcome: "quarantined",
  payment_status: "completed",
  invoice_status: null,
  original_amount: "137.00",
  manual_refunded_amount: "0.00",
  refunded_amount: "23.00",
  disputed_amount: "0.00",
  effective_reversal: "23.00",
  payment_amount: "114.00",
  invoice_amount_paid: null,
});

const effectInput = {
  target: {
    domain: "fee" as const,
    id: "pay-lifecycle-137",
    tenantId: "11111111-1111-1111-1111-111111111137",
    amount: "137.00",
    currency: "KES",
    status: "completed",
  },
  eventId: "evt_shape_guard",
  effectType: "refund" as const,
  effectId: "refund_shape_guard",
  originalAmount: "137.00",
  refundedAmount: "23.00",
  disputeAmount: null,
  providerCurrency: "KES",
  providerLivemode: true,
  providerSource: "tenant" as const,
  providerStatus: "succeeded",
};

Deno.test("resolved Stripe effect success rejects malformed terminal truth", async () => {
  const mutations: Array<[string, Record<string, unknown>]> = [
    ["numeric money", { ...validEffectResponse(), payment_amount: 114 }],
    ["numeric manual refund", {
      ...validEffectResponse(),
      manual_refunded_amount: 1,
    }],
    ["negative money", { ...validEffectResponse(), refunded_amount: "-1.00" }],
    ["noncanonical money", {
      ...validEffectResponse(),
      original_amount: "0137.00",
    }],
    [
      "missing field",
      (() => {
        const value = validEffectResponse() as Record<string, unknown>;
        delete value.effective_reversal;
        return value;
      })(),
    ],
    ["extra field", {
      ...validEffectResponse(),
      tenant_id: effectInput.target.tenantId,
    }],
    ["invalid outcome", { ...validEffectResponse(), outcome: "success" }],
    ["invalid payment status", {
      ...validEffectResponse(),
      payment_status: "pending",
    }],
    ["invalid invoice status", {
      ...validEffectResponse(),
      invoice_status: "settled",
    }],
    ["invalid nullability", {
      ...validEffectResponse(),
      invoice_amount_paid: false,
    }],
    ["refunded exceeds original", {
      ...validEffectResponse(),
      refunded_amount: "138.00",
      effective_reversal: "137.00",
      payment_amount: "0.00",
      payment_status: "refunded",
    }],
    ["manual refund exceeds original", {
      ...validEffectResponse(),
      manual_refunded_amount: "138.00",
      effective_reversal: "137.00",
      payment_amount: "0.00",
      payment_status: "refunded",
    }],
    ["manual plus provider refunds exceed original", {
      ...validEffectResponse(),
      original_amount: "100.00",
      manual_refunded_amount: "60.00",
      refunded_amount: "50.00",
      effective_reversal: "100.00",
      payment_amount: "0.00",
      payment_status: "refunded",
    }],
    ["manual plus provider refund and dispute exceed original", {
      ...validEffectResponse(),
      original_amount: "100.00",
      manual_refunded_amount: "50.00",
      refunded_amount: "25.00",
      disputed_amount: "26.00",
      effective_reversal: "100.00",
      payment_amount: "0.00",
      payment_status: "disputed",
    }],
    ["disputed exceeds original", {
      ...validEffectResponse(),
      disputed_amount: "138.00",
      effective_reversal: "137.00",
      payment_amount: "0.00",
      payment_status: "disputed",
    }],
    ["effective reversal drifts", {
      ...validEffectResponse(),
      effective_reversal: "22.99",
      payment_amount: "114.01",
    }],
    ["remaining payment drifts", {
      ...validEffectResponse(),
      payment_amount: "114.01",
    }],
    ["quarantine claims an ordinary invoice", {
      ...validEffectResponse(),
      invoice_status: "partial",
      invoice_amount_paid: "114.00",
    }],
  ];

  for (const [label, response] of mutations) {
    await assertRejects(
      () =>
        applyStripeFinancialEffect(
          { applyFinancialEffect: () => Promise.resolve(response) },
          effectInput,
        ),
      Error,
      "atomic Stripe financial effect returned invalid",
      label,
    );
  }
});

Deno.test("Stripe effect truth includes manual and provider reversals exactly once", async () => {
  const response = {
    ...validEffectResponse(),
    outcome: "applied",
    invoice_status: "partial",
    invoice_amount_paid: "70.00",
    original_amount: "100.00",
    manual_refunded_amount: "20.00",
    refunded_amount: "10.00",
    disputed_amount: "0.00",
    effective_reversal: "30.00",
    payment_amount: "70.00",
  };
  const input = {
    ...effectInput,
    target: { ...effectInput.target, amount: "100.00" },
    originalAmount: "100.00",
    refundedAmount: "10.00",
  };

  assertEquals(
    await applyStripeFinancialEffect(
      { applyFinancialEffect: () => Promise.resolve(response) },
      input,
    ),
    response,
  );

  for (
    const mutation of [
      { ...response, effective_reversal: "10.00", payment_amount: "90.00" },
      { ...response, payment_status: "refunded" },
      { ...response, manual_refunded_amount: "20.01" },
    ]
  ) {
    await assertRejects(
      () =>
        applyStripeFinancialEffect(
          { applyFinancialEffect: () => Promise.resolve(mutation) },
          input,
        ),
      Error,
      "atomic Stripe financial effect returned invalid",
    );
  }
});

Deno.test("a partial subscription reversal preserves exact refund-required truth", async () => {
  const response = {
    ...validEffectResponse(),
    outcome: "applied",
    payment_status: "refund_required",
  };
  const subscriptionInput = {
    ...effectInput,
    target: {
      ...effectInput.target,
      domain: "subscription" as const,
      status: "refund_required",
    },
    providerSource: "platform" as const,
  };
  assertEquals(
    await applyStripeFinancialEffect(
      { applyFinancialEffect: () => Promise.resolve(response) },
      subscriptionInput,
    ),
    response,
  );
  await assertRejects(
    () =>
      applyStripeFinancialEffect(
        { applyFinancialEffect: () => Promise.resolve(response) },
        effectInput,
      ),
    Error,
    "invalid payment status",
  );
});

function exactWholeMajorUnits(value: unknown): bigint {
  if (typeof value !== "string" || !/^(?:0|[1-9]\d*)\.00$/.test(value)) {
    throw new Error("lifecycle test double received non-whole exact money");
  }
  return BigInt(value.slice(0, -3));
}

function wholeMajorUnitsText(value: bigint): string {
  return `${value}.00`;
}

function minWholeMajorUnits(left: bigint, right: bigint): bigint {
  return left < right ? left : right;
}

function lifecycleHarness(options: {
  status?: string;
  refunded?: bigint;
  invoicePaid?: bigint;
  rpcError?: { message: string };
} = {}) {
  const state = {
    payment: {
      id: "pay-lifecycle-137",
      tenant_id: "11111111-1111-1111-1111-111111111137",
      amount: "137.00",
      currency: "KES",
      status: options.status ?? "completed",
      payment_reference: "pi_lifecycle_137",
    },
    refunded: options.refunded ?? 0n,
    disputes: new Map<string, bigint>(),
    failedRefunds: new Set<string>(),
    invoicePaid: options.invoicePaid ?? 431n,
    invoiceStatus: "partial",
    paymentAmountWrites: 0,
    invoiceAmountWrites: 0,
    rpcCalls: [] as Array<Record<string, unknown>>,
    readCount: 0,
    gatewayListCount: 0,
    gatewayRetrieveCount: 0,
  };

  const db = {
    from(table: string) {
      state.readCount += 1;
      return {
        select(_columns: string) {
          const query = {
            eq(_column: string, _value: unknown) {
              return query;
            },
            maybeSingle() {
              return Promise.resolve({
                data: table === "payments"
                  ? structuredClone(state.payment)
                  : null,
                error: null,
              });
            },
          };
          return query;
        },
      };
    },
    applyFinancialEffect(args: Record<string, unknown>) {
      state.rpcCalls.push(structuredClone(args));
      if (options.rpcError) {
        return Promise.reject(new Error(options.rpcError.message));
      }

      const priorRefunded = state.refunded;
      const priorDisputed = [...state.disputes.values()].reduce(
        (sum, value) => sum + value,
        0n,
      );
      if (args.refunded_amount !== null) {
        state.refunded = exactWholeMajorUnits(args.refunded_amount);
      }
      if (args.effect_type === "refund_failure") {
        state.failedRefunds.add(String(args.effect_id));
      }
      if (args.effect_type === "dispute") {
        state.disputes.set(
          String(args.effect_id),
          exactWholeMajorUnits(args.dispute_amount),
        );
      }
      const disputed = [...state.disputes.values()].reduce(
        (sum, value) => sum + value,
        0n,
      );
      const priorEffective = minWholeMajorUnits(
        137n,
        priorRefunded + priorDisputed,
      );
      const nextEffective = minWholeMajorUnits(
        137n,
        state.refunded + disputed,
      );
      const delta = nextEffective - priorEffective;
      if (delta !== 0n) {
        state.invoicePaid -= delta;
        state.invoiceStatus = state.invoicePaid > 0n ? "partial" : "pending";
        state.paymentAmountWrites += 1;
        state.invoiceAmountWrites += 1;
      }
      state.payment.status = state.refunded >= 137n
        ? "refunded"
        : nextEffective >= 137n && disputed > 0n
        ? "disputed"
        : "completed";

      return Promise.resolve({
        outcome: delta === 0n ? "unchanged" : "applied",
        payment_status: state.payment.status,
        invoice_status: state.invoiceStatus,
        original_amount: "137.00",
        manual_refunded_amount: "0.00",
        refunded_amount: wholeMajorUnitsText(state.refunded),
        disputed_amount: wholeMajorUnitsText(disputed),
        effective_reversal: wholeMajorUnitsText(nextEffective),
        payment_amount: wholeMajorUnitsText(137n - nextEffective),
        invoice_amount_paid: wholeMajorUnitsText(state.invoicePaid),
      });
    },
  };

  const gateway: StripeLifecycleGateway = {
    listChargeRefunds(_chargeId, _startingAfter) {
      state.gatewayListCount += 1;
      return Promise.resolve({
        data: [
          {
            id: "re_still_active_23",
            amount: 2_300,
            currency: "kes",
            status: "succeeded",
          },
          {
            id: "re_failed_tag_114",
            amount: 11_400,
            currency: "kes",
            status: "failed",
          },
        ],
        hasMore: false,
      });
    },
    retrieveCharge(_chargeId) {
      state.gatewayRetrieveCount += 1;
      return Promise.resolve({
        id: "ch_lifecycle_137",
        amount: 13_700,
        amount_captured: 13_700,
        currency: "kes",
        payment_intent: "pi_lifecycle_137",
      });
    },
  };

  return { db, gateway, state };
}

Deno.test("charge.refund.updated failed restores only the failed KES amount", async () => {
  const fake = lifecycleHarness({
    status: "refunded",
    refunded: 137n,
    invoicePaid: 294n,
  });
  const event = {
    id: "evt_refund_failed_tag_251",
    type: "charge.refund.updated",
    data: {
      object: {
        id: "re_failed_tag_114",
        amount: 11_400,
        currency: "kes",
        status: "failed",
        failure_reason: "declined",
        charge: "ch_lifecycle_137",
        payment_intent: "pi_lifecycle_137",
      },
    },
  };

  assertEquals(
    await processStripeFinancialLifecycleEvent(fake.db, fake.gateway, event),
    "handled-applied",
  );
  assertEquals(fake.state.refunded, 23n);
  assertEquals(fake.state.invoicePaid, 408n);
  assertEquals(fake.state.payment.status, "completed");
  assertEquals(fake.state.failedRefunds.size, 1);
  assertEquals(fake.state.rpcCalls.length, 1);
  assertEquals(fake.state.rpcCalls[0].refunded_amount, "23.00");
  assertEquals(fake.state.rpcCalls[0].effect_id, "re_failed_tag_114");
  assertEquals(fake.state.rpcCalls[0].failure_reason, "declined");
  assertEquals(fake.state.paymentAmountWrites, 1);
  assertEquals(fake.state.invoiceAmountWrites, 1);

  await processStripeFinancialLifecycleEvent(fake.db, fake.gateway, event);
  assertEquals(fake.state.refunded, 23n);
  assertEquals(fake.state.invoicePaid, 408n);
  assertEquals(fake.state.failedRefunds.size, 1);
  assertEquals(fake.state.rpcCalls.length, 2);
  assertEquals(fake.state.paymentAmountWrites, 1);
  assertEquals(fake.state.invoiceAmountWrites, 1);
});

Deno.test("charge.refund.updated canceled restores the exact snapshot once", async () => {
  const fake = lifecycleHarness({
    status: "refunded",
    refunded: 137n,
    invoicePaid: 294n,
  });
  const event = {
    id: "evt_refund_canceled_tag_252",
    type: "charge.refund.updated",
    data: {
      object: {
        id: "re_canceled_tag_114",
        amount: 11_400,
        currency: "kes",
        status: "canceled",
        failure_reason: null,
        charge: "ch_lifecycle_137",
        payment_intent: "pi_lifecycle_137",
      },
    },
  };

  assertEquals(
    await processStripeFinancialLifecycleEvent(fake.db, fake.gateway, event),
    "handled-applied",
  );
  assertEquals(fake.state.refunded, 23n);
  assertEquals(fake.state.invoicePaid, 408n);
  assertEquals(fake.state.payment.status, "completed");
  assertEquals(fake.state.rpcCalls.length, 1);
  assertEquals(fake.state.rpcCalls[0].refunded_amount, "23.00");
  assertEquals(fake.state.rpcCalls[0].provider_status, "canceled");

  await processStripeFinancialLifecycleEvent(fake.db, fake.gateway, event);
  assertEquals(fake.state.refunded, 23n);
  assertEquals(fake.state.invoicePaid, 408n);
  assertEquals(fake.state.rpcCalls.length, 2);
  assertEquals(fake.state.paymentAmountWrites, 1);
  assertEquals(fake.state.invoiceAmountWrites, 1);
});

Deno.test("dispute withdrawal, reinstatement, and loss converge exactly", async () => {
  const fake = lifecycleHarness();
  const dispute = {
    id: "dp_tagged_59",
    amount: 5_900,
    currency: "kes",
    status: "needs_response",
    charge: "ch_lifecycle_137",
    payment_intent: "pi_lifecycle_137",
  };

  await processStripeFinancialLifecycleEvent(fake.db, fake.gateway, {
    id: "evt_dispute_created_257",
    type: "charge.dispute.created",
    data: { object: dispute },
  });
  assertEquals(fake.state.invoicePaid, 372n);
  assertEquals(fake.state.payment.status, "completed");
  assertEquals(fake.state.disputes.get("dp_tagged_59"), 59n);

  await processStripeFinancialLifecycleEvent(fake.db, fake.gateway, {
    id: "evt_dispute_withdrawn_263",
    type: "charge.dispute.funds_withdrawn",
    data: { object: { ...dispute, status: "under_review" } },
  });
  assertEquals(fake.state.invoicePaid, 372n);
  assertEquals(fake.state.invoiceAmountWrites, 1);

  await processStripeFinancialLifecycleEvent(fake.db, fake.gateway, {
    id: "evt_dispute_reinstated_269",
    type: "charge.dispute.funds_reinstated",
    data: { object: { ...dispute, status: "won" } },
  });
  assertEquals(fake.state.invoicePaid, 431n);
  assertEquals(fake.state.payment.status, "completed");
  assertEquals(fake.state.disputes.get("dp_tagged_59"), 0n);

  await processStripeFinancialLifecycleEvent(fake.db, fake.gateway, {
    id: "evt_dispute_closed_lost_271",
    type: "charge.dispute.closed",
    data: {
      object: { ...dispute, amount: 13_700, status: "lost" },
    },
  });
  assertEquals(fake.state.invoicePaid, 294n);
  assertEquals(fake.state.payment.status, "disputed");
  assertEquals(fake.state.disputes.get("dp_tagged_59"), 137n);
  assertEquals(fake.state.rpcCalls.length, 4);
  assertEquals(fake.state.paymentAmountWrites, 3);
  assertEquals(fake.state.invoiceAmountWrites, 3);
});

Deno.test("warning dispute updates do not move money", async () => {
  const fake = lifecycleHarness();
  await processStripeFinancialLifecycleEvent(fake.db, fake.gateway, {
    id: "evt_warning_update_277",
    type: "charge.dispute.updated",
    data: {
      object: {
        id: "dp_warning_0",
        amount: 137,
        currency: "kes",
        status: "warning_under_review",
        charge: "ch_lifecycle_137",
        payment_intent: "pi_lifecycle_137",
      },
    },
  });
  assertEquals(fake.state.invoicePaid, 431n);
  assertEquals(fake.state.payment.status, "completed");
  assertEquals(fake.state.disputes.get("dp_warning_0"), 0n);
  assertEquals(fake.state.paymentAmountWrites, 0);
  assertEquals(fake.state.invoiceAmountWrites, 0);
});

Deno.test("non-failed refund updates and unrelated events are untouched", async () => {
  const fake = lifecycleHarness();
  assertEquals(
    await processStripeFinancialLifecycleEvent(fake.db, fake.gateway, {
      id: "evt_refund_reference_only_281",
      type: "charge.refund.updated",
      data: { object: { id: "re_reference", status: "succeeded" } },
    }),
    "handled-no-effect",
  );
  assertEquals(
    await processStripeFinancialLifecycleEvent(fake.db, fake.gateway, {
      id: "evt_cash_balance_refund_282",
      type: "refund.updated",
      data: { object: { id: "re_cash_balance", status: "failed" } },
    }),
    "unrelated",
  );
  assertEquals(
    await processStripeFinancialLifecycleEvent(fake.db, fake.gateway, {
      id: "evt_customer_unrelated_283",
      type: "customer.updated",
      data: { object: { id: "cus_unrelated_283" } },
    }),
    "unrelated",
  );
  assertEquals(fake.state.readCount, 0);
  assertEquals(fake.state.rpcCalls.length, 0);
  assertEquals(fake.state.gatewayListCount, 0);
  assertEquals(fake.state.gatewayRetrieveCount, 0);
  assertEquals(fake.state.invoicePaid, 431n);
});

Deno.test("a rejected lifecycle relay is thrown for provider retry", async () => {
  const fake = lifecycleHarness({
    rpcError: { message: "invoice-tag-431 unavailable" },
  });
  await assertRejects(
    () =>
      processStripeFinancialLifecycleEvent(fake.db, fake.gateway, {
        id: "evt_dispute_retry_293",
        type: "charge.dispute.funds_withdrawn",
        data: {
          object: {
            id: "dp_retry_37",
            amount: 37,
            currency: "kes",
            status: "under_review",
            charge: "ch_lifecycle_137",
            payment_intent: "pi_lifecycle_137",
          },
        },
      }),
    Error,
    "invoice-tag-431 unavailable",
  );
  assertEquals(fake.state.invoicePaid, 431n);
  assertEquals(fake.state.paymentAmountWrites, 0);
  assertEquals(fake.state.invoiceAmountWrites, 0);
});

Deno.test("subscription disputes use the exact captured USD Decimal", async () => {
  const rpcCalls: Array<Record<string, unknown>> = [];
  let chargeReads = 0;
  const db = {
    from(table: string) {
      return {
        select(_columns: string) {
          const query = {
            eq(_column: string, _value: unknown) {
              return query;
            },
            maybeSingle() {
              return Promise.resolve({
                data: table === "subscription_payments"
                  ? {
                    id: "sub-payment-400",
                    tenant_id: "11111111-1111-1111-1111-111111111500",
                    amount: "400.00",
                    currency: "USD",
                    status: "completed",
                  }
                  : null,
                error: null,
              });
            },
          };
          return query;
        },
      };
    },
    applyFinancialEffect(args: Record<string, unknown>) {
      rpcCalls.push(args);
      return Promise.resolve({
        outcome: "applied",
        payment_status: "completed",
        invoice_status: "partial",
        original_amount: "500.00",
        manual_refunded_amount: "0.00",
        refunded_amount: "100.00",
        disputed_amount: "50.00",
        effective_reversal: "150.00",
        payment_amount: "350.00",
        invoice_amount_paid: null,
      });
    },
  };
  const gateway: StripeLifecycleGateway = {
    listChargeRefunds() {
      throw new Error("disputes do not need a refund-list read");
    },
    retrieveCharge() {
      chargeReads += 1;
      return Promise.resolve({
        id: "ch_subscription_500",
        amount: 50_000,
        amount_captured: 50_000,
        currency: "usd",
        payment_intent: "pi_subscription_500",
      });
    },
  };

  assertEquals(
    await processStripeFinancialLifecycleEvent(
      db,
      gateway,
      {
        id: "evt_subscription_dispute_317",
        type: "charge.dispute.created",
        data: {
          object: {
            id: "dp_subscription_50",
            amount: 5_000,
            currency: "usd",
            status: "needs_response",
            charge: "ch_subscription_500",
            payment_intent: "pi_subscription_500",
          },
        },
      },
      undefined,
      "platform",
    ),
    "handled-applied",
  );
  assertEquals(chargeReads, 1);
  assertEquals(rpcCalls.length, 1);
  assertEquals(rpcCalls[0].payment_domain, "subscription");
  assertEquals(rpcCalls[0].original_amount, "500.00");
  assertEquals(rpcCalls[0].dispute_amount, "50.00");
  assertEquals(rpcCalls[0].refunded_amount, null);
  assertEquals(rpcCalls[0].provider_source, "platform");
});

Deno.test("a provider currency mismatch fails before either ledger moves", async () => {
  const fake = lifecycleHarness();
  await assertRejects(
    () =>
      processStripeFinancialLifecycleEvent(fake.db, fake.gateway, {
        id: "evt_currency_mismatch_331",
        type: "charge.dispute.created",
        data: {
          object: {
            id: "dp_usd_into_kes",
            amount: 5_900,
            currency: "usd",
            status: "needs_response",
            charge: "ch_lifecycle_137",
            payment_intent: "pi_lifecycle_137",
          },
        },
      }),
    Error,
    "USD effect cannot change KES fee ledgers",
  );
  assertEquals(fake.state.rpcCalls.length, 0);
  assertEquals(fake.state.invoicePaid, 431n);
  assertEquals(fake.state.paymentAmountWrites, 0);
  assertEquals(fake.state.invoiceAmountWrites, 0);
});

Deno.test("retrieved Stripe charge identity is exact before lifecycle effects", async () => {
  for (
    const event of [
      {
        id: "evt_wrong_refund_charge",
        type: "charge.refund.updated",
        data: {
          object: {
            id: "re_wrong_charge",
            amount: 100,
            currency: "kes",
            status: "failed",
            charge: "ch_expected_refund",
          },
        },
      },
      {
        id: "evt_wrong_dispute_charge",
        type: "charge.dispute.created",
        data: {
          object: {
            id: "dp_wrong_charge",
            amount: 100,
            currency: "kes",
            status: "needs_response",
            charge: "ch_expected_dispute",
          },
        },
      },
    ]
  ) {
    let relationReads = 0;
    let effectCalls = 0;
    let chargeReads = 0;
    const db = {
      from() {
        relationReads += 1;
        throw new Error(
          "a mismatched provider identity must fail before reads",
        );
      },
      applyFinancialEffect() {
        effectCalls += 1;
        return Promise.resolve(null);
      },
    };
    const gateway: StripeLifecycleGateway = {
      listChargeRefunds() {
        throw new Error("a mismatched charge must fail before refund paging");
      },
      retrieveCharge() {
        chargeReads += 1;
        return Promise.resolve({
          id: "ch_different",
          amount: 13_700,
          amount_captured: 13_700,
          currency: "kes",
          payment_intent: "pi_lifecycle_137",
        });
      },
    };

    await assertRejects(
      () => processStripeFinancialLifecycleEvent(db, gateway, event),
      Error,
      "returned a different identity",
    );
    assertEquals(chargeReads, 1);
    assertEquals(relationReads, 0);
    assertEquals(effectCalls, 0);
  }
});

Deno.test("cross-domain provider-reference collisions cause zero lifecycle effects", async () => {
  for (
    const subscriptionTenant of [
      "11111111-1111-1111-1111-111111111137",
      "22222222-2222-2222-2222-222222222222",
    ]
  ) {
    const queried: string[] = [];
    let effectCalls = 0;
    let gatewayCalls = 0;
    const db = {
      from(table: string) {
        queried.push(table);
        return {
          select(_columns: string) {
            const query = {
              eq(_column: string, _value: unknown) {
                return query;
              },
              maybeSingle() {
                return Promise.resolve({
                  data: table === "payments"
                    ? {
                      id: "fee-payment-poison",
                      tenant_id: "11111111-1111-1111-1111-111111111137",
                      amount: "137.00",
                      currency: "KES",
                      status: "completed",
                    }
                    : {
                      id: "subscription-payment-poison",
                      tenant_id: subscriptionTenant,
                      amount: "137.00",
                      currency: "USD",
                      status: "completed",
                    },
                  error: null,
                });
              },
            };
            return query;
          },
        };
      },
      applyFinancialEffect() {
        effectCalls += 1;
        return Promise.resolve(null);
      },
    };
    const gateway: StripeLifecycleGateway = {
      listChargeRefunds() {
        gatewayCalls += 1;
        return Promise.resolve({ data: [], hasMore: false });
      },
      retrieveCharge() {
        gatewayCalls += 1;
        return Promise.resolve({});
      },
    };

    await assertRejects(
      () =>
        processStripeFinancialLifecycleEvent(db, gateway, {
          id: "evt_cross_domain_poison",
          type: "charge.dispute.created",
          data: {
            object: {
              id: "dp_cross_domain_poison",
              amount: 100,
              currency: "kes",
              status: "needs_response",
              charge: "ch_cross_domain_poison",
              payment_intent: "pi_cross_domain_poison",
            },
          },
        }),
      Error,
      "ambiguous across financial domains",
    );
    assertEquals(queried, ["payments", "subscription_payments"]);
    assertEquals(effectCalls, 0);
    assertEquals(gatewayCalls, 0);
  }
});

Deno.test("an unmapped financial event throws instead of being acknowledged", async () => {
  let reads = 0;
  let rpcCalls = 0;
  const db = {
    from(_table: string) {
      reads += 1;
      return {
        select(_columns: string) {
          const query = {
            eq(_column: string, _value: unknown) {
              return query;
            },
            maybeSingle() {
              return Promise.resolve({ data: null, error: null });
            },
          };
          return query;
        },
      };
    },
    applyFinancialEffect() {
      rpcCalls += 1;
      return Promise.resolve(null);
    },
  };
  const gateway: StripeLifecycleGateway = {
    listChargeRefunds() {
      throw new Error("unmapped dispute must not list refunds");
    },
    retrieveCharge() {
      throw new Error("embedded PaymentIntent needs no charge lookup");
    },
  };

  await assertRejects(
    () =>
      processStripeFinancialLifecycleEvent(db, gateway, {
        id: "evt_unmapped_dispute_337",
        type: "charge.dispute.funds_withdrawn",
        data: {
          object: {
            id: "dp_unmapped_41",
            amount: 41,
            currency: "kes",
            status: "under_review",
            charge: "ch_unmapped_41",
            payment_intent: "pi_unmapped_41",
          },
        },
      }),
    Error,
    "has no local financial target",
  );
  assertEquals(reads, 2);
  assertEquals(rpcCalls, 0);
});
