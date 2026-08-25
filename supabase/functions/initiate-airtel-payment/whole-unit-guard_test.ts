// Behavioral proof for the Airtel whole-unit provider guard.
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
  type AirtelPaymentHandlerDependencies,
  handleInitiateAirtelPayment,
} from "./index.ts";

const USER_ID = "airtel-user-tagged";
const TENANT_ID = "airtel-tenant-tagged";
const INVOICE_ID = "10000000-0000-4000-8000-000000000049";

type QueryResult = { data: unknown; error: unknown };
type ProviderCall = {
  url: string;
  init?: RequestInit;
};

function query(result: QueryResult) {
  const chain: Record<string, unknown> = {};
  for (const method of ["select", "eq", "is", "maybeSingle"]) {
    chain[method] = () => chain;
  }
  chain.then = (
    resolve: (value: QueryResult) => unknown,
    reject: (reason: unknown) => unknown,
  ) => Promise.resolve(result).then(resolve, reject);
  return chain;
}

function fakeSupabase(totalAmount: string) {
  const results: Record<string, QueryResult[]> = {
    profiles: [{ data: { tenant_id: TENANT_ID }, error: null }],
    user_roles: [{ data: [{ role: "finance" }], error: null }],
    subscription_invoices: [
      {
        data: { total_amount: totalAmount, currency: "KES", status: "sent" },
        error: null,
      },
      {
        data: { total_amount: totalAmount, currency: "KES", status: "sent" },
        error: null,
      },
    ],
    subscription_payments: [
      { data: [], error: null },
      { data: [], error: null },
    ],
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
      return query(result);
    },
  };
}

function request() {
  return new Request("https://edge.test/initiate-airtel-payment", {
    method: "POST",
    headers: {
      Authorization: "Bearer airtel-token-tagged",
      "Content-Type": "application/json",
      origin: "https://portal.test",
    },
    body: JSON.stringify({
      phone_number: "0712345678",
      amount: 999999,
      invoice_id: INVOICE_ID,
      reference: "AIR-TAGGED",
    }),
  });
}

function harness(totalAmount: string) {
  const reserveAmounts: unknown[] = [];
  const providerCalls: ProviderCall[] = [];
  const client = fakeSupabase(totalAmount);
  const env: Record<string, string> = {
    SUPABASE_URL: "https://airtel.test.supabase.co",
    SUPABASE_SERVICE_ROLE_KEY: "airtel-service-role-tagged",
    AIRTEL_CLIENT_ID: "airtel-client-tagged",
    AIRTEL_CLIENT_SECRET: "airtel-secret-tagged",
    AIRTEL_ENVIRONMENT: "sandbox",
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
          id: "airtel-reservation-tagged",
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
      if (url.endsWith("/auth/oauth2/token")) {
        return Promise.resolve(
          new Response(JSON.stringify({ access_token: "airtel-access" }), {
            status: 200,
          }),
        );
      }
      return Promise.resolve(
        new Response(JSON.stringify({ status: { code: "200" } }), {
          status: 200,
        }),
      );
    }) as typeof fetch,
  } satisfies Partial<AirtelPaymentHandlerDependencies>;

  return { dependencies, providerCalls, reserveAmounts };
}

Deno.test("INV-VERIFY-001: Airtel rejects a fractional ledger balance before reservation or HTTP", async () => {
  const { dependencies, providerCalls, reserveAmounts } = harness("100.49");

  const response = await handleInitiateAirtelPayment(request(), dependencies);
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
        "Airtel Money requires a whole-KES outstanding balance; use card/Stripe for this invoice.",
      code: "WHOLE_KES_REQUIRED",
    },
    reserveAmounts: [],
    providerRequestCount: 0,
  });
});

Deno.test("INV-SEC-003: Airtel sends a whole-unit balance exactly as stored", async () => {
  const { dependencies, providerCalls, reserveAmounts } = harness("100.00");

  const response = await handleInitiateAirtelPayment(request(), dependencies);
  const body = await response.json();

  assertEquals(response.status, 200);
  assertEquals(body.success, true);
  assertEquals(reserveAmounts, ["100.00"]);
  assertEquals(providerCalls.length, 2);
  const collectionCall = providerCalls.find((call) =>
    call.url.endsWith("/merchant/v1/payments/")
  );
  assertExists(collectionCall);
  const providerBody = JSON.parse(String(collectionCall.init?.body));
  assertEquals(providerBody.transaction.amount, 100);
});
