// Behavioral proof for the MTN whole-unit provider guard.
//
// INV-VERIFY-001: the class-level source enumeration in
// ../_shared/provider-whole-unit-amount_test.ts proves every initiator contains
// a guard before its reservation call, but source text cannot prove that branch
// executes. These tests invoke the exported live handler with observable
// reservation and provider boundaries; disabling the rejection branch must
// therefore turn the fractional case red. The whole-unit control also proves
// the guard still admits legitimate traffic (INV-SEC-003), while the asserted
// amount preserves INV-MONEY-004's provider-only exactness.
import {
  assertEquals,
  assertExists,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  handleInitiateMtnPayment,
  type MtnPaymentHandlerDependencies,
} from "./index.ts";

const USER_ID = "mtn-user-tagged";
const TENANT_ID = "mtn-tenant-tagged";
const INVOICE_ID = "20000000-0000-4000-8000-000000000049";

type QueryResult = { data: unknown; error: unknown };
type ProviderCall = {
  url: string;
  init?: RequestInit;
};
type DatabaseUpdate = {
  table: string;
  values: Record<string, unknown>;
  filters: Array<[string, unknown]>;
};
type HarnessOptions = {
  roleRows?: Array<{ role: string }>;
  invoiceReads?: QueryResult[];
  paymentReads?: QueryResult[];
  tokenBody?: string;
};

function query(
  result: QueryResult,
  table: string,
  updates: DatabaseUpdate[],
) {
  const chain: Record<string, unknown> = {};
  let update: DatabaseUpdate | undefined;
  for (const method of ["select", "is", "maybeSingle", "insert"]) {
    chain[method] = () => chain;
  }
  chain.eq = (column: string, value: unknown) => {
    update?.filters.push([column, value]);
    return chain;
  };
  chain.update = (values: Record<string, unknown>) => {
    update = { table, values, filters: [] };
    updates.push(update);
    return chain;
  };
  chain.then = (
    resolve: (value: QueryResult) => unknown,
    reject: (reason: unknown) => unknown,
  ) => Promise.resolve(result).then(resolve, reject);
  return chain;
}

function fakeSupabase(
  totalAmount: string,
  options: HarnessOptions,
  updates: DatabaseUpdate[],
) {
  const invoice = {
    total_amount: totalAmount,
    currency: "UGX",
    status: "sent",
  };
  const results: Record<string, QueryResult[]> = {
    profiles: [{ data: { tenant_id: TENANT_ID }, error: null }],
    user_roles: [{
      data: options.roleRows ?? [{ role: "finance" }],
      error: null,
    }],
    subscription_invoices: options.invoiceReads ?? [
      { data: invoice, error: null },
      { data: invoice, error: null },
    ],
    subscription_payments: options.paymentReads ?? [
      { data: [], error: null },
      { data: [], error: null },
    ],
    idempotency_keys: [{ data: null, error: null }],
  };
  return {
    auth: {
      getUser: () =>
        Promise.resolve({
          data: { user: { id: USER_ID } },
          error: null,
        }),
    },
    from: (table: string) => {
      const result = results[table]?.shift();
      if (!result) throw new Error(`Unexpected Supabase access: ${table}`);
      return query(result, table, updates);
    },
  };
}

function request() {
  return new Request("https://edge.test/initiate-mtn-payment", {
    method: "POST",
    headers: {
      Authorization: "Bearer mtn-token-tagged",
      "Content-Type": "application/json",
      origin: "https://portal.test",
    },
    body: JSON.stringify({
      phone_number: "0772123456",
      amount: 999999,
      invoice_id: INVOICE_ID,
      reference: "MTN-TAGGED",
    }),
  });
}

function harness(totalAmount: string, options: HarnessOptions = {}) {
  const reserveAmounts: unknown[] = [];
  const providerCalls: ProviderCall[] = [];
  const updates: DatabaseUpdate[] = [];
  const client = fakeSupabase(totalAmount, options, updates);
  const env: Record<string, string> = {
    SUPABASE_URL: "https://mtn.test.supabase.co",
    SUPABASE_SERVICE_ROLE_KEY: "mtn-service-role-tagged",
    MTN_SUBSCRIPTION_KEY: "mtn-subscription-tagged",
    MTN_API_USER: "mtn-api-user-tagged",
    MTN_API_KEY: "mtn-api-key-tagged",
    MTN_CALLBACK_URL: "https://edge.test/mtn-webhook",
    MTN_ENVIRONMENT: "sandbox",
  };

  const dependencies = {
    getEnv: (name: string) => env[name],
    createSupabaseClient: (() => client) as never,
    reserveSubscriptionCollection: ((options: {
      amount: unknown;
      paymentReference: string;
    }) => {
      reserveAmounts.push(options.amount);
      return Promise.resolve({
        allowed: true,
        value: {
          id: "mtn-reservation-tagged",
          payment_reference: options.paymentReference,
        },
      });
    }) as never,
    fetcher: ((
      input: string | URL | Request,
      init?: RequestInit,
    ) => {
      const url = String(input);
      providerCalls.push({ url, init });
      if (url.endsWith("/collection/token/")) {
        return Promise.resolve(
          new Response(
            options.tokenBody ?? JSON.stringify({ access_token: "mtn-access" }),
            {
              status: 200,
            },
          ),
        );
      }
      return Promise.resolve(new Response(null, { status: 202 }));
    }) as typeof fetch,
  } satisfies Partial<MtnPaymentHandlerDependencies>;

  return { dependencies, providerCalls, reserveAmounts, updates };
}

Deno.test("INV-VERIFY-001: MTN rejects a fractional ledger balance before reservation or HTTP", async () => {
  const { dependencies, providerCalls, reserveAmounts } = harness("100.49");

  const response = await handleInitiateMtnPayment(request(), dependencies);
  const body = await response.json();

  assertEquals({
    status: response.status,
    body,
    reserveAmounts,
    providerRequestCount: providerCalls.length,
  }, {
    status: 400,
    body: {
      error:
        "MTN Mobile Money requires a whole-UGX outstanding balance; use card/Stripe for this invoice.",
      code: "WHOLE_UGX_REQUIRED",
    },
    reserveAmounts: [],
    providerRequestCount: 0,
  });
});

Deno.test("INV-SEC-003: MTN sends a whole-unit balance exactly as stored", async () => {
  const { dependencies, providerCalls, reserveAmounts } = harness("100.00");

  const response = await handleInitiateMtnPayment(request(), dependencies);
  const body = await response.json();

  assertEquals(response.status, 200);
  assertEquals(body.success, true);
  assertEquals(reserveAmounts, ["100.00"]);
  assertEquals(providerCalls.length, 2);
  const requestToPay = providerCalls.find((call) =>
    call.url.endsWith("/collection/v1_0/requesttopay")
  );
  assertExists(requestToPay);
  const providerBody = JSON.parse(String(requestToPay.init?.body));
  assertEquals(providerBody.amount, "100");
});

Deno.test("INV-AUTHZ-003: MTN rejects a non-finance caller before reservation or provider dispatch", async () => {
  const { dependencies, providerCalls, reserveAmounts, updates } = harness(
    "100.00",
    { roleRows: [{ role: "teacher" }] },
  );

  const response = await handleInitiateMtnPayment(request(), dependencies);

  assertEquals(response.status, 403);
  assertEquals(reserveAmounts, []);
  assertEquals(providerCalls, []);
  assertEquals(updates, []);
});

Deno.test("INV-CONC-003: MTN retires a stale reservation and never dispatches a changed balance", async () => {
  const { dependencies, providerCalls, reserveAmounts, updates } = harness(
    "100.00",
    {
      paymentReads: [
        { data: [], error: null },
        { data: [{ amount: "10.00" }], error: null },
        { data: [{ id: "mtn-reservation-tagged" }], error: null },
      ],
    },
  );

  const response = await handleInitiateMtnPayment(request(), dependencies);
  const body = await response.json();

  assertEquals(response.status, 409);
  assertEquals(body.code, "PAYMENT_BALANCE_CHANGED");
  assertEquals(reserveAmounts, ["100.00"]);
  assertEquals(providerCalls, []);
  assertEquals(updates.length, 1);
  assertEquals(updates[0].table, "subscription_payments");
  assertEquals(updates[0].values.status, "failed");
  assertEquals(updates[0].filters, [
    ["id", "mtn-reservation-tagged"],
    ["tenant_id", TENANT_ID],
    ["payment_reference", updates[0].filters[2][1]],
    ["status", "pending"],
  ]);
  assertEquals(typeof updates[0].filters[2][1], "string");
});

Deno.test("INV-TRUTH-001: MTN rejects terminal invoices before reservation", async () => {
  const { dependencies, providerCalls, reserveAmounts } = harness("100.00", {
    invoiceReads: [{
      data: { total_amount: "100.00", currency: "UGX", status: "paid" },
      error: null,
    }],
  });

  const response = await handleInitiateMtnPayment(request(), dependencies);
  const body = await response.json();

  assertEquals(response.status, 409);
  assertEquals(body.code, "INVOICE_NOT_PAYABLE");
  assertEquals(reserveAmounts, []);
  assertEquals(providerCalls, []);
});

Deno.test("INV-MONEY-001: MTN rejects a non-UGX invoice before reservation", async () => {
  const { dependencies, providerCalls, reserveAmounts } = harness("100.00", {
    invoiceReads: [{
      data: { total_amount: "100.00", currency: "USD", status: "sent" },
      error: null,
    }],
    paymentReads: [{ data: [], error: null }],
  });

  const response = await handleInitiateMtnPayment(request(), dependencies);
  const body = await response.json();

  assertEquals(response.status, 400);
  assertEquals(body.code, "CURRENCY_NOT_SUPPORTED");
  assertEquals(reserveAmounts, []);
  assertEquals(providerCalls, []);
});

Deno.test("INV-CONC-003: MTN retires a reservation when the token body is invalid JSON", async () => {
  const { dependencies, providerCalls, reserveAmounts, updates } = harness(
    "100.00",
    {
      tokenBody: "<html>gateway error</html>",
      paymentReads: [
        { data: [], error: null },
        { data: [], error: null },
        { data: [{ id: "mtn-reservation-tagged" }], error: null },
      ],
    },
  );

  const response = await handleInitiateMtnPayment(request(), dependencies);

  assertEquals(response.status, 500);
  assertEquals(reserveAmounts, ["100.00"]);
  assertEquals(providerCalls.length, 1);
  assertEquals(updates.length, 1);
  assertEquals(updates[0].values.status, "failed");
  assertEquals(updates[0].filters[0], ["id", "mtn-reservation-tagged"]);
  assertEquals(updates[0].filters.at(-1), ["status", "pending"]);
});
