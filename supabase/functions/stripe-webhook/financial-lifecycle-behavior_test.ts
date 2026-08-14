import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  processStripeFinancialLifecycleEvent,
  type StripeLifecycleGateway,
} from "./stripe-financial-lifecycle.ts";

function lifecycleHarness(options: {
  status?: string;
  refunded?: number;
  invoicePaid?: number;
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
    refunded: options.refunded ?? 0,
    disputes: new Map<string, number>(),
    failedRefunds: new Set<string>(),
    invoicePaid: options.invoicePaid ?? 431,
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
    rpc(fn: string, args: Record<string, unknown>) {
      assertEquals(fn, "apply_stripe_financial_effect");
      state.rpcCalls.push(structuredClone(args));
      if (options.rpcError) {
        return Promise.resolve({ data: null, error: options.rpcError });
      }

      const priorRefunded = state.refunded;
      const priorDisputed = [...state.disputes.values()].reduce(
        (sum, value) => sum + value,
        0,
      );
      if (args.p_refunded_amount !== null) {
        state.refunded = Number(args.p_refunded_amount);
      }
      if (args.p_effect_type === "refund_failure") {
        state.failedRefunds.add(String(args.p_effect_id));
      }
      if (args.p_effect_type === "dispute") {
        state.disputes.set(
          String(args.p_effect_id),
          Number(args.p_dispute_amount),
        );
      }
      const disputed = [...state.disputes.values()].reduce(
        (sum, value) => sum + value,
        0,
      );
      const priorEffective = Math.min(137, priorRefunded + priorDisputed);
      const nextEffective = Math.min(137, state.refunded + disputed);
      const delta = nextEffective - priorEffective;
      if (delta !== 0) {
        state.invoicePaid -= delta;
        state.invoiceStatus = state.invoicePaid > 0 ? "partial" : "pending";
        state.paymentAmountWrites += 1;
        state.invoiceAmountWrites += 1;
      }
      state.payment.status = state.refunded >= 137
        ? "refunded"
        : nextEffective >= 137 && disputed > 0
        ? "disputed"
        : "completed";

      return Promise.resolve({
        data: {
          outcome: delta === 0 ? "unchanged" : "applied",
          payment_status: state.payment.status,
          invoice_status: state.invoiceStatus,
          original_amount: "137.00",
          refunded_amount: state.refunded.toFixed(2),
          disputed_amount: disputed.toFixed(2),
          effective_reversal: nextEffective.toFixed(2),
          payment_amount: (137 - nextEffective).toFixed(2),
          invoice_amount_paid: state.invoicePaid.toFixed(2),
        },
        error: null,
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
    refunded: 137,
    invoicePaid: 294,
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
  assertEquals(fake.state.refunded, 23);
  assertEquals(fake.state.invoicePaid, 408);
  assertEquals(fake.state.payment.status, "completed");
  assertEquals(fake.state.failedRefunds.size, 1);
  assertEquals(fake.state.rpcCalls.length, 1);
  assertEquals(fake.state.rpcCalls[0].p_refunded_amount, "23.00");
  assertEquals(fake.state.rpcCalls[0].p_effect_id, "re_failed_tag_114");
  assertEquals(fake.state.rpcCalls[0].p_failure_reason, "declined");
  assertEquals(fake.state.paymentAmountWrites, 1);
  assertEquals(fake.state.invoiceAmountWrites, 1);

  await processStripeFinancialLifecycleEvent(fake.db, fake.gateway, event);
  assertEquals(fake.state.refunded, 23);
  assertEquals(fake.state.invoicePaid, 408);
  assertEquals(fake.state.failedRefunds.size, 1);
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
  assertEquals(fake.state.invoicePaid, 372);
  assertEquals(fake.state.payment.status, "completed");
  assertEquals(fake.state.disputes.get("dp_tagged_59"), 59);

  await processStripeFinancialLifecycleEvent(fake.db, fake.gateway, {
    id: "evt_dispute_withdrawn_263",
    type: "charge.dispute.funds_withdrawn",
    data: { object: { ...dispute, status: "under_review" } },
  });
  assertEquals(fake.state.invoicePaid, 372);
  assertEquals(fake.state.invoiceAmountWrites, 1);

  await processStripeFinancialLifecycleEvent(fake.db, fake.gateway, {
    id: "evt_dispute_reinstated_269",
    type: "charge.dispute.funds_reinstated",
    data: { object: { ...dispute, status: "won" } },
  });
  assertEquals(fake.state.invoicePaid, 431);
  assertEquals(fake.state.payment.status, "completed");
  assertEquals(fake.state.disputes.get("dp_tagged_59"), 0);

  await processStripeFinancialLifecycleEvent(fake.db, fake.gateway, {
    id: "evt_dispute_closed_lost_271",
    type: "charge.dispute.closed",
    data: {
      object: { ...dispute, amount: 13_700, status: "lost" },
    },
  });
  assertEquals(fake.state.invoicePaid, 294);
  assertEquals(fake.state.payment.status, "disputed");
  assertEquals(fake.state.disputes.get("dp_tagged_59"), 137);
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
  assertEquals(fake.state.invoicePaid, 431);
  assertEquals(fake.state.payment.status, "completed");
  assertEquals(fake.state.disputes.get("dp_warning_0"), 0);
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
  assertEquals(fake.state.invoicePaid, 431);
});

Deno.test("a resolved lifecycle RPC error is thrown for provider retry", async () => {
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
    "atomic Stripe financial effect failed",
  );
  assertEquals(fake.state.invoicePaid, 431);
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
    rpc(_fn: string, args: Record<string, unknown>) {
      rpcCalls.push(args);
      return Promise.resolve({
        data: {
          outcome: "applied",
          payment_status: "completed",
          invoice_status: "partial",
          original_amount: "500.00",
          refunded_amount: "100.00",
          disputed_amount: "50.00",
          effective_reversal: "150.00",
          payment_amount: "350.00",
          invoice_amount_paid: null,
        },
        error: null,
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
    await processStripeFinancialLifecycleEvent(db, gateway, {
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
    }),
    "handled-applied",
  );
  assertEquals(chargeReads, 1);
  assertEquals(rpcCalls.length, 1);
  assertEquals(rpcCalls[0].p_payment_domain, "subscription");
  assertEquals(rpcCalls[0].p_original_amount, "500.00");
  assertEquals(rpcCalls[0].p_dispute_amount, "50.00");
  assertEquals(rpcCalls[0].p_refunded_amount, null);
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
  assertEquals(fake.state.invoicePaid, 431);
  assertEquals(fake.state.paymentAmountWrites, 0);
  assertEquals(fake.state.invoiceAmountWrites, 0);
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
    rpc() {
      rpcCalls += 1;
      return Promise.resolve({ data: null, error: null });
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
