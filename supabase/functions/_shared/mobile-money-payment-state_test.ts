import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  type PaymentStateClient,
  transitionPaymentState,
} from "./mobile-money-payment-state.ts";

type Filter = [string, unknown];

function fakeClient(result: {
  data: { id: string } | null;
  error: unknown;
}) {
  const filters: Filter[] = [];
  const client: PaymentStateClient = {
    from(_table: string) {
      return {
        update(_values: Record<string, unknown>) {
          const mutation = {
            eq(column: string, value: unknown) {
              filters.push([column, value]);
              return mutation;
            },
            select(_columns: string) {
              return mutation;
            },
            maybeSingle() {
              return Promise.resolve(result);
            },
          };
          return mutation;
        },
      };
    },
  };
  return { client, filters };
}

Deno.test("a resolved database error is retryable, never misreported as a concurrent replay", async () => {
  const { client } = fakeClient({
    data: null,
    error: { message: "connection reset" },
  });
  const result = await transitionPaymentState(client, {
    table: "payments",
    id: "payment-1",
    tenantId: "tenant-1",
    fromStatus: "pending",
    values: { status: "completed" },
  });
  assertEquals(result.state, "retryable-error");
});

Deno.test("a clean zero-row compare-and-set is the benign concurrent replay", async () => {
  const { client } = fakeClient({ data: null, error: null });
  const result = await transitionPaymentState(client, {
    table: "payments",
    id: "payment-1",
    tenantId: "tenant-1",
    fromStatus: "pending",
    values: { status: "completed" },
  });
  assertEquals(result.state, "unchanged");
});

Deno.test("the transition is always tenant- and source-status-scoped", async () => {
  const { client, filters } = fakeClient({
    data: { id: "payment-1" },
    error: null,
  });
  const result = await transitionPaymentState(client, {
    table: "subscription_payments",
    id: "payment-1",
    tenantId: "tenant-1",
    fromStatus: "completed",
    values: { status: "pending" },
  });
  assertEquals(result.state, "updated");
  assertEquals(filters, [
    ["id", "payment-1"],
    ["tenant_id", "tenant-1"],
    ["status", "completed"],
  ]);
});
