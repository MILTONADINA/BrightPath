import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";

import { createGeneratePdfReportHandler } from "../generate-pdf-report/index.ts";
import { createGenerateReceiptPdfHandler } from "../generate-receipt-pdf/index.ts";
import { createProcessFeeRemindersHandler } from "../process-fee-reminders/index.ts";
import { createSendPaymentReminderHandler } from "../send-payment-reminder/index.ts";

const TENANT = "10000000-0000-4000-8000-000000000001";
const USER = "20000000-0000-4000-8000-000000000001";
const INVOICE = "30000000-0000-4000-8000-000000000001";
const PAYMENT = "40000000-0000-4000-8000-000000000001";
const MIGRATION =
  "20260826090000_finance_relation_coherence_materializations.sql";

const missingFunction = (name: string) => ({
  code: "PGRST202",
  message: `Could not find the function public.${name} in the schema cache`,
});

function queryBuilder(result: { data: unknown; error: unknown }) {
  const builder = {
    select: () => builder,
    eq: () => builder,
    in: () => builder,
    order: () => builder,
    range: () => builder,
    maybeSingle: () => Promise.resolve(result),
    single: () => Promise.resolve(result),
    then: (
      resolve: (value: unknown) => unknown,
      reject: (reason: unknown) => unknown,
    ) => Promise.resolve(result).then(resolve, reject),
  };
  return builder;
}

async function exactPendingResponse(
  response: Response,
  feature: string,
): Promise<void> {
  assertEquals(response.status, 503);
  assertEquals(await response.json(), {
    error: "PENDING_SCHEMA_UNAVAILABLE",
    feature,
    migration: MIGRATION,
  });
}

Deno.test("pending schema: manual reminder returns named 503 before provider/log effects", async () => {
  const calls = { rpc: 0, provider: 0, writes: 0 };
  const client = {
    rpc(name: string) {
      calls.rpc++;
      return Promise.resolve({ data: null, error: missingFunction(name) });
    },
    from() {
      calls.writes++;
      throw new Error("no table read/write may follow the schema boundary");
    },
    functions: {
      invoke() {
        calls.provider++;
        throw new Error("provider dispatch must not run");
      },
    },
  };
  const handler = createSendPaymentReminderHandler({
    createClient: () => client,
    authorizeCaller: async () => ({
      ok: true,
      userId: USER,
      tenantId: TENANT,
      roles: [{ role: "finance", organization_id: null }],
    }),
  });
  const response = await handler(
    new Request("https://edge.test/reminder", {
      method: "POST",
      headers: {
        Authorization: "Bearer verified-token",
        "Content-Type": "application/json",
        "X-Idempotency-Key": "reminder-once",
      },
      body: JSON.stringify({ invoice_id: INVOICE, channel: "sms" }),
    }),
  );
  // Keep a direct observation of the production handler response in this test.
  // Gate 44 deliberately does not infer behavioural proof through helpers.
  assertEquals(response.status, 503);
  await exactPendingResponse(
    response,
    "finance-reminder-invoice-materialization",
  );
  assertEquals(calls, { rpc: 1, provider: 0, writes: 0 });
});

Deno.test("pending schema: receipt returns named 503 before tenant/HTML success work", async () => {
  const calls = { rpc: 0, tenantReads: 0, effects: 0 };
  const client = {
    from(table: string) {
      if (table === "user_roles") {
        return queryBuilder({
          data: [{ role: "finance", organization_id: null }],
          error: null,
        });
      }
      calls.tenantReads++;
      throw new Error(`unexpected post-boundary table ${table}`);
    },
    rpc(name: string) {
      calls.rpc++;
      return Promise.resolve({ data: null, error: missingFunction(name) });
    },
    functions: {
      invoke() {
        calls.effects++;
        throw new Error("receipt generation has no provider effect");
      },
    },
  };
  const handler = createGenerateReceiptPdfHandler({
    createClient: () => client,
    resolveCaller: async () => ({ tenantId: TENANT, userId: USER }),
  });
  const response = await handler(
    new Request("https://edge.test/receipt", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ payment_id: PAYMENT }),
    }),
  );
  assertEquals(response.status, 503);
  await exactPendingResponse(
    response,
    "finance-receipt-payment-materialization",
  );
  assertEquals(calls, { rpc: 1, tenantReads: 0, effects: 0 });
});

Deno.test("pending schema: scheduled reminders return named 503 before claim/send/log", async () => {
  const calls = { rpc: 0, claimsOrLogs: 0, provider: 0 };
  const rule = {
    id: "50000000-0000-4000-8000-000000000001",
    tenant_id: TENANT,
    days_before_due: 1,
    days_after_due: null,
    reminder_type: "email",
    is_active: true,
  };
  const client = {
    from(table: string) {
      if (table === "fee_reminder_rules") {
        return queryBuilder({ data: [rule], error: null });
      }
      if (table === "tenants") {
        return queryBuilder({
          data: [{ id: TENANT, timezone: "Africa/Nairobi" }],
          error: null,
        });
      }
      calls.claimsOrLogs++;
      throw new Error(`claim/log table ${table} must not be reached`);
    },
    rpc(name: string) {
      calls.rpc++;
      return Promise.resolve({ data: null, error: missingFunction(name) });
    },
    functions: {
      invoke() {
        calls.provider++;
        throw new Error("provider dispatch must not run");
      },
    },
  };
  const oldSecret = Deno.env.get("CRON_SECRET");
  Deno.env.set("CRON_SECRET", "cron-secret");
  try {
    const handler = createProcessFeeRemindersHandler({
      createClient: () => client,
    });
    const response = await handler(
      new Request("https://edge.test/process", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Cron-Secret": "cron-secret",
        },
        body: "{}",
      }),
    );
    assertEquals(response.status, 503);
    await exactPendingResponse(
      response,
      "finance-reminder-page-materialization",
    );
    assertEquals(calls, { rpc: 1, claimsOrLogs: 0, provider: 0 });
  } finally {
    if (oldSecret === undefined) Deno.env.delete("CRON_SECRET");
    else Deno.env.set("CRON_SECRET", oldSecret);
  }
});

Deno.test("pending schema: finance report returns named 503 before success/materialization", async () => {
  const calls = { rpc: 0, unexpectedTables: 0, effects: 0 };
  const client = {
    from(table: string) {
      if (table === "user_roles") {
        return queryBuilder({
          data: [{ role: "finance", organization_id: null }],
          error: null,
        });
      }
      if (table === "tenants") {
        return queryBuilder({
          data: { timezone: "Africa/Nairobi" },
          error: null,
        });
      }
      calls.unexpectedTables++;
      throw new Error(`unexpected report table ${table}`);
    },
    rpc(name: string) {
      calls.rpc++;
      return Promise.resolve({ data: null, error: missingFunction(name) });
    },
    functions: {
      invoke() {
        calls.effects++;
        throw new Error("report generation has no provider effect");
      },
    },
  };
  const handler = createGeneratePdfReportHandler({
    createClient: () => client,
    resolveCaller: async () => ({ tenantId: TENANT, userId: USER }),
    now: () => new Date("2026-08-26T12:00:00.000Z"),
  });
  const response = await handler(
    new Request("https://edge.test/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "fee_collection",
        filters: {},
        format: "html",
      }),
    }),
  );
  await exactPendingResponse(response, "finance-report-page-materialization");
  assertEquals(calls, { rpc: 1, unexpectedTables: 0, effects: 0 });
});
