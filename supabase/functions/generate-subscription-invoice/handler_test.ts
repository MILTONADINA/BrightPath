// INV-VERIFY-024: behavioural proof for the served generate-subscription-invoice
// handler. Every case drives the REAL exported factory through a recording
// service-role client double, so the JWT check, the tenant-wide role gate, the
// cross-tenant write guard, the idempotency reservation and the
// subscription_invoices insert are exercised, not read as text.
//
// supabase-js resolves failures as { error } and never throws (INV-CONC-003),
// so the doubles answer with { data, error } exactly as PostgREST would.
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

import { createGenerateSubscriptionInvoiceHandler } from "./index.ts";

const TENANT_A = "10000000-0000-4000-8000-00000000000a";
const TENANT_B = "10000000-0000-4000-8000-00000000000b";
const USER = "20000000-0000-4000-8000-000000000001";
const PLAN_INSTANCE = "30000000-0000-4000-8000-000000000001";
const PLAN_DEFINITION = "40000000-0000-4000-8000-000000000001";

interface Result {
  data: unknown;
  error: unknown;
}

interface Operation {
  table: string;
  action: "select" | "insert" | "update" | "delete";
  payload: unknown;
  filters: unknown[][];
}

type TableScript = (operation: Operation) => Result;

function recordingClient(
  options: {
    user?: { id: string } | null;
    authError?: unknown;
    tables?: Record<string, TableScript>;
  },
) {
  const operations: Operation[] = [];
  const client = {
    auth: {
      getUser(_token: string) {
        return Promise.resolve({
          data: { user: options.user === undefined ? { id: USER } : options.user },
          error: options.authError ?? null,
        });
      },
    },
    from(table: string) {
      const operation: Operation = {
        table,
        action: "select",
        payload: undefined,
        filters: [],
      };
      let mutated = false;
      const settle = () => {
        operations.push(operation);
        const script = options.tables?.[table];
        if (!script) throw new Error(`unexpected table access: ${table}`);
        return Promise.resolve(script(operation));
      };
      const filter = (name: string) => (...args: unknown[]) => {
        operation.filters.push([name, ...args]);
        return builder;
      };
      const mutate = (action: Operation["action"]) => (payload?: unknown) => {
        mutated = true;
        operation.action = action;
        operation.payload = payload;
        return builder;
      };
      const builder: Record<string, unknown> = {
        select: (...args: unknown[]) => {
          if (!mutated) operation.action = "select";
          operation.filters.push(["select", ...args]);
          return builder;
        },
        insert: mutate("insert"),
        update: mutate("update"),
        delete: mutate("delete"),
        eq: filter("eq"),
        is: filter("is"),
        lte: filter("lte"),
        contains: filter("contains"),
        order: filter("order"),
        limit: filter("limit"),
        maybeSingle: () => settle(),
        single: () => settle(),
        then: (
          resolve: (value: Result) => unknown,
          reject: (reason: unknown) => unknown,
        ) => settle().then(resolve, reject),
      };
      return builder;
    },
  };
  return { client, operations };
}

function invoiceRequest(
  body: unknown = {
    planInstanceId: PLAN_INSTANCE,
    billingPeriodStart: "2026-11-01T00:00:00.000Z",
    billingPeriodEnd: "2026-11-30T23:59:59.000Z",
  },
  headers: Record<string, string> = { Authorization: "Bearer caller-jwt" },
): Request {
  return new Request("https://edge.test/generate-subscription-invoice", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

const ok = (data: unknown): Result => ({ data, error: null });

function happyTables(
  overrides: Record<string, TableScript> = {},
): Record<string, TableScript> {
  return {
    user_roles: () => ok([{ role: "finance", tenant_id: TENANT_A }]),
    plan_instances: () =>
      ok({
        tenant_id: TENANT_A,
        plan_definition_id: PLAN_DEFINITION,
        billing_cycle: "monthly",
      }),
    plan_definitions: () =>
      ok({ monthly_price: "100.00", yearly_price: "1000.00", status: "active" }),
    tenants: () => ok({ settings: {} }),
    idempotency_keys: (operation) => {
      if (operation.action === "insert") return ok(null);
      if (operation.action === "update" || operation.action === "delete") {
        return ok([{ key: "reserved" }]);
      }
      return ok(null);
    },
    subscription_invoices: (operation) =>
      operation.action === "insert"
        ? ok({ id: "invoice-1", ...(operation.payload as object) })
        : ok([]),
    ...overrides,
  };
}

function handlerWith(fake: ReturnType<typeof recordingClient>) {
  let clientsCreated = 0;
  const handler = createGenerateSubscriptionInvoiceHandler({
    createClient: () => {
      clientsCreated++;
      return fake.client;
    },
  });
  return { handler, clientsCreated: () => clientsCreated };
}

const invoiceWrites = (operations: Operation[]) =>
  operations.filter((op) =>
    op.table === "subscription_invoices" && op.action === "insert"
  );

Deno.test("generate-subscription-invoice: a missing Authorization header is 401 before any client is built", async () => {
  const fake = recordingClient({ tables: happyTables() });
  const { handler, clientsCreated } = handlerWith(fake);

  const response = await handler(invoiceRequest(undefined, {}));

  assertEquals(response.status, 401);
  assertEquals(await response.json(), { error: "Missing authorization" });
  assertEquals(clientsCreated(), 0);
  assertEquals(fake.operations, []);
});

Deno.test("generate-subscription-invoice: an unverifiable JWT is 401 and reads no table", async () => {
  const fake = recordingClient({
    user: null,
    authError: { message: "invalid JWT" },
    tables: happyTables(),
  });
  const { handler } = handlerWith(fake);

  const response = await handler(invoiceRequest());

  assertEquals(response.status, 401);
  assertEquals(await response.json(), { error: "Unauthorized" });
  assertEquals(fake.operations, []);
});

Deno.test("generate-subscription-invoice: a user_roles outage is 503, never a 403 denial, and mints nothing", async () => {
  const fake = recordingClient({
    tables: happyTables({
      user_roles: () => ({ data: null, error: { message: "upstream timeout" } }),
    }),
  });
  const { handler } = handlerWith(fake);

  const response = await handler(invoiceRequest());

  assertEquals(response.status, 503);
  assertEquals(await response.json(), {
    error: "Unable to verify user permissions",
  });
  assertEquals(fake.operations.map((op) => op.table), ["user_roles"]);
});

Deno.test("generate-subscription-invoice: only tenant-wide roles are read for tenant-wide billing", async () => {
  const fake = recordingClient({ tables: happyTables() });
  const { handler } = handlerWith(fake);

  const response = await handler(invoiceRequest());

  assertEquals(response.status, 200);
  const roleRead = fake.operations.find((op) => op.table === "user_roles");
  assert(roleRead, "the caller's roles must be read");
  assertEquals(
    roleRead.filters.filter(([name]) => name !== "select"),
    [["eq", "user_id", USER], ["is", "organization_id", null]],
  );
});

Deno.test("generate-subscription-invoice: a non-finance role is 403 before the plan instance is read", async () => {
  const fake = recordingClient({
    tables: happyTables({
      user_roles: () => ok([{ role: "teacher", tenant_id: TENANT_A }]),
    }),
  });
  const { handler } = handlerWith(fake);

  const response = await handler(invoiceRequest());

  assertEquals(response.status, 403);
  assertEquals(await response.json(), { error: "Forbidden" });
  assertEquals(fake.operations.map((op) => op.table), ["user_roles"]);
});

Deno.test("generate-subscription-invoice: a finance role in another tenant cannot mint this tenant's invoice", async () => {
  const fake = recordingClient({
    tables: happyTables({
      user_roles: () => ok([{ role: "finance", tenant_id: TENANT_B }]),
    }),
  });
  const { handler } = handlerWith(fake);

  const response = await handler(invoiceRequest());

  assertEquals(response.status, 403);
  assertEquals(await response.json(), { error: "Forbidden" });
  assertEquals(
    fake.operations.map((op) => op.table),
    ["user_roles", "plan_instances"],
  );
  assertEquals(invoiceWrites(fake.operations), []);
});

Deno.test("generate-subscription-invoice: a plan-instance outage is 503, not a 404", async () => {
  const fake = recordingClient({
    tables: happyTables({
      plan_instances: () => ({ data: null, error: { message: "timeout" } }),
    }),
  });
  const { handler } = handlerWith(fake);

  const response = await handler(invoiceRequest());

  assertEquals(response.status, 503);
  assertEquals(await response.json(), {
    error: "Unable to load the plan instance",
  });
  assertEquals(invoiceWrites(fake.operations), []);
});

Deno.test("generate-subscription-invoice: missing body fields are 400 and nothing is reserved", async () => {
  const fake = recordingClient({ tables: happyTables() });
  const { handler } = handlerWith(fake);

  const response = await handler(invoiceRequest({ planInstanceId: PLAN_INSTANCE }));

  assertEquals(response.status, 400);
  assertEquals(await response.json(), { error: "Missing required fields" });
  assertEquals(fake.operations.map((op) => op.table), ["user_roles"]);
});

Deno.test("generate-subscription-invoice: mints the server-priced invoice after claiming the reservation", async () => {
  const fake = recordingClient({ tables: happyTables() });
  const { handler } = handlerWith(fake);

  const response = await handler(
    invoiceRequest({
      planInstanceId: PLAN_INSTANCE,
      billingPeriodStart: "2026-11-01T00:00:00.000Z",
      billingPeriodEnd: "2026-11-30T23:59:59.000Z",
      tenantId: TENANT_B,
      amount: "0.01",
    }),
  );

  assertEquals(response.status, 200);
  const body = await response.json();
  assertEquals(body.success, true);
  assertEquals(body.invoice.tenant_id, TENANT_A);
  assertEquals(body.invoice.total_amount, "100.00");

  const [insert] = invoiceWrites(fake.operations);
  assert(insert, "exactly one subscription invoice must be inserted");
  const row = insert.payload as Record<string, unknown>;
  assertEquals(row.tenant_id, TENANT_A);
  assertEquals(row.amount, "100.00");
  assertEquals(row.billing_period_start, "2026-11-01");
  assertEquals(row.billing_period_end, "2026-11-30");
  assertEquals(row.status, "pending");

  const sequence = fake.operations.map((op) => `${op.table}:${op.action}`);
  const reservedAt = sequence.indexOf("idempotency_keys:insert");
  const dedupAt = sequence.indexOf("subscription_invoices:select");
  const insertAt = sequence.indexOf("subscription_invoices:insert");
  const completedAt = sequence.indexOf("idempotency_keys:update");
  assert(reservedAt >= 0 && reservedAt < dedupAt, "reserve before the dedup read");
  assert(dedupAt < insertAt && insertAt < completedAt, "complete after the insert");
  assertEquals(sequence.includes("idempotency_keys:delete"), false);
});

Deno.test("generate-subscription-invoice: a resolved insert error is 500 and releases the reservation", async () => {
  const fake = recordingClient({
    tables: happyTables({
      subscription_invoices: (operation) =>
        operation.action === "insert"
          ? { data: null, error: { message: "violates not-null constraint" } }
          : ok([]),
    }),
  });
  const { handler } = handlerWith(fake);

  const response = await handler(invoiceRequest());

  assertEquals(response.status, 500);
  assertEquals(await response.json(), { error: "Failed to generate invoice" });
  const sequence = fake.operations.map((op) => `${op.table}:${op.action}`);
  assertEquals(sequence.includes("idempotency_keys:delete"), true);
  assertEquals(sequence.includes("idempotency_keys:update"), false);
});

Deno.test("generate-subscription-invoice: a failed reservation release is surfaced, not hidden", async () => {
  const fake = recordingClient({
    tables: happyTables({
      subscription_invoices: (operation) =>
        operation.action === "insert"
          ? { data: null, error: { message: "insert failed" } }
          : ok([]),
      idempotency_keys: (operation) =>
        operation.action === "delete"
          ? { data: null, error: { message: "release failed" } }
          : ok(null),
    }),
  });
  const { handler } = handlerWith(fake);

  const response = await handler(invoiceRequest());

  assertEquals(response.status, 500);
  assertEquals(await response.json(), {
    error: "Failed to generate invoice",
    code: "RESERVATION_RELEASE_FAILED",
  });
});

Deno.test("generate-subscription-invoice: an in-flight reservation is 409 and mints nothing", async () => {
  const fake = recordingClient({
    tables: happyTables({
      idempotency_keys: (operation) => {
        if (operation.action === "insert") {
          return { data: null, error: { code: "23505", message: "duplicate" } };
        }
        return ok({
          response: { __idempotencyPending: true },
          status_code: 102,
          expires_at: new Date(Date.now() + 60_000).toISOString(),
        });
      },
    }),
  });
  const { handler } = handlerWith(fake);

  const response = await handler(invoiceRequest());

  assertEquals(response.status, 409);
  assertEquals(await response.json(), {
    error: "Invoice generation already in progress",
  });
  assertEquals(invoiceWrites(fake.operations), []);
});

// P8-66 / PLC-AC6: a plan instance that confers nothing is never billed.
for (const status of ["draft", "cancelled", "Cancelled"]) {
  Deno.test(`a ${status} plan instance is never invoiced`, async () => {
    const fake = recordingClient({
      tables: happyTables({
        plan_instances: () =>
          ok({
            tenant_id: TENANT_A,
            plan_definition_id: PLAN_DEFINITION,
            billing_cycle: "monthly",
            status,
          }),
      }),
    });
    const { handler } = handlerWith(fake);
    const response = await handler(invoiceRequest());
    assertEquals(response.status, 409);
    assertEquals((await response.json()).code, "INVOICE_PRICING_CONFLICT");
    assertEquals(
      fake.operations.filter((o) =>
        o.table === "subscription_invoices" ||
        o.table === "idempotency_keys"
      ),
      [],
    );
  });
}
