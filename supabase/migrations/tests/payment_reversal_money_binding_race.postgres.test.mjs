import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import pg from "pg";

// BP-PAYMENT-REVERSAL-001 (PR #436 gate round 3, RACE-1): the reversal source
// binding (20261108150000) and the payment money guard (20261108150100) must
// serialise on the payment row under READ COMMITTED. Two independent
// connections interleave deterministically: the first statement is held open,
// the second is started without awaiting, and the first is committed only once
// the second has either blocked on a lock or finished. The end state must never
// show a reversal whose amount differs from its payment's amount.
//
// PGlite is single-connection, so this proof needs real PostgreSQL. The gate
// runner provisions PostgreSQL 17 and passes a dedicated database URL.
const { Client } = pg;
const here = dirname(fileURLToPath(import.meta.url));
const migrationDir = process.env.MIGRATIONS_DIR ?? join(here, "..");

const IDS = {
  tenant: "10000000-0000-0000-0000-000000000001",
  org: "20000000-0000-0000-0000-000000000001",
  student: "40000000-0000-0000-0000-000000000001",
  invoice: "80000000-0000-0000-0000-000000000001",
  payment: "90000000-0000-0000-0000-000000000001",
  preparer: "a0000000-0000-0000-0000-000000000001",
};

function raceDatabaseUrl() {
  const raw = process.env.PAYMENT_REVERSAL_RACE_POSTGRES_URL;
  if (!raw) throw new Error("PAYMENT_REVERSAL_RACE_POSTGRES_URL is required");
  const url = new URL(raw);
  if (
    !["localhost", "127.0.0.1", "::1"].includes(url.hostname) ||
    !/^brightpath_payment_reversal_race_[a-z0-9_]+$/.test(url.pathname.slice(1))
  ) {
    throw new Error(
      "PAYMENT_REVERSAL_RACE_POSTGRES_URL must target a dedicated local brightpath_payment_reversal_race_* database",
    );
  }
  return raw;
}

// The reversal chain is every payment_reversal migration, in version order.
// Discovery (not a hand-kept list) means a new fix migration is always applied.
function reversalChain() {
  return readdirSync(migrationDir)
    .filter((file) => /^\d{14}_payment_reversal_.*\.sql$/.test(file))
    .sort();
}

async function resetAndInitialize(admin) {
  await admin.query(`
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        CREATE ROLE anon NOLOGIN;
      END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        CREATE ROLE authenticated NOLOGIN;
      END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
        CREATE ROLE service_role NOLOGIN BYPASSRLS;
      END IF;
    END $$;
    DROP SCHEMA public CASCADE;
    CREATE SCHEMA public;
    GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
    -- Supabase grants service_role ALL on new public tables by default.
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO service_role;
    CREATE TABLE public.tenants (id UUID PRIMARY KEY);
    CREATE TABLE public.organizations (id UUID PRIMARY KEY);
    CREATE TABLE public.students (id UUID PRIMARY KEY);
    CREATE TABLE public.invoices (id UUID PRIMARY KEY);
    CREATE TABLE public.payments (
      id UUID PRIMARY KEY,
      tenant_id UUID NOT NULL,
      organization_id UUID,
      student_id UUID NOT NULL,
      invoice_id UUID,
      amount DECIMAL(15,2) NOT NULL,
      payment_method VARCHAR(50) NOT NULL,
      currency VARCHAR(3),
      status VARCHAR(50) NOT NULL DEFAULT 'completed',
      deleted_at TIMESTAMPTZ
    );
    INSERT INTO public.tenants VALUES ('${IDS.tenant}');
    INSERT INTO public.organizations VALUES ('${IDS.org}');
    INSERT INTO public.students VALUES ('${IDS.student}');
    INSERT INTO public.invoices VALUES ('${IDS.invoice}');
    INSERT INTO public.payments (id, tenant_id, organization_id, student_id, invoice_id, amount, payment_method, currency)
      VALUES ('${IDS.payment}', '${IDS.tenant}', '${IDS.org}', '${IDS.student}', '${IDS.invoice}', 1234.56, 'cheque', 'KES');
  `);
  for (const file of reversalChain()) {
    await admin.query(readFileSync(resolve(migrationDir, file), "utf8"));
  }
}

async function connect(url) {
  const client = new Client({ connectionString: url });
  await client.connect();
  return client;
}

// Start a statement without awaiting it. `state.done` flips when it settles.
// The rejection handler is attached here so an early refusal is never an
// unhandled rejection while the test is still waiting on another connection.
function track(promise) {
  const state = { done: false };
  const settled = promise.then(
    (value) => {
      state.done = true;
      return value;
    },
    (error) => {
      state.done = true;
      throw error;
    },
  );
  settled.catch(() => {});
  return { state, promise: settled };
}

// Wait until the backend is blocked on a heavyweight lock or its statement has
// settled. Returns which one happened, so the test can assert the serialisation.
async function untilBlockedOrSettled(admin, pid, state) {
  const deadline = Date.now() + 10_000;
  while (!state.done) {
    const row = await admin.query(
      "SELECT wait_event_type FROM pg_stat_activity WHERE pid = $1",
      [pid],
    );
    if (row.rows[0]?.wait_event_type === "Lock") return "blocked";
    if (Date.now() > deadline) {
      throw new Error("the racing statement neither blocked nor settled");
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, 5));
  }
  return "settled";
}

function outcomeOf(promise) {
  return promise.then(
    () => "accepted",
    (error) => String(error.message),
  );
}

async function mismatchedPairs(admin) {
  const result = await admin.query(`
    SELECT p.amount::text AS payment_amount, r.amount::text AS reversal_amount
      FROM public.payment_reversals r
      JOIN public.payments p ON p.id = r.payment_id
     WHERE p.amount <> r.amount`);
  return result.rows;
}

function insertRequestedSql() {
  return `INSERT INTO public.payment_reversals
      (tenant_id, organization_id, payment_id, student_id, amount, currency,
       payment_method, reason, idempotency_key, request_digest, requested_by)
    VALUES ($1, $2, $3, $4, '1234.56', 'KES', 'cheque', 'Cheque returned',
            $5, $6, $7)`;
}

function insertRequestedParams() {
  return [
    IDS.tenant,
    IDS.org,
    IDS.payment,
    IDS.student,
    `reversal:${IDS.payment}:race`,
    "b".repeat(64),
    IDS.preparer,
  ];
}

async function withConnections(t, body) {
  const url = raceDatabaseUrl();
  const admin = await connect(url);
  const a = await connect(url);
  const b = await connect(url);
  t.after(async () => {
    await Promise.allSettled([a.end(), b.end(), admin.end()]);
  });
  await resetAndInitialize(admin);
  const pids = {
    a: (await a.query("SELECT pg_backend_pid() AS pid")).rows[0].pid,
    b: (await b.query("SELECT pg_backend_pid() AS pid")).rows[0].pid,
  };
  await body({ admin, a, b, pids });
}

test("RACE-1a: a payment money update open ahead of a reversal insert cannot leave a mismatched reversal", async (t) => {
  await withConnections(t, async ({ admin, a, b, pids }) => {
    await a.query("BEGIN");
    await a.query("SET ROLE service_role");
    await a.query("UPDATE public.payments SET amount = 999.00 WHERE id = $1", [IDS.payment]);

    await b.query("BEGIN");
    await b.query("SET ROLE service_role");
    const insert = track(b.query(insertRequestedSql(), insertRequestedParams()));
    const bState = await untilBlockedOrSettled(admin, pids.b, insert.state);

    await a.query("COMMIT");
    const outcome = await outcomeOf(insert.promise);
    await b.query(outcome === "accepted" ? "COMMIT" : "ROLLBACK");

    assert.deepEqual(await mismatchedPairs(admin), [], "end state shows a reversal that differs from its payment");
    assert.match(outcome, /must match the amount, method, student, currency and organization/);
    assert.equal(bState, "blocked", "the reversal insert must wait behind the open payment update");
  });
});

test("RACE-1b: a reversal insert open ahead of a payment money update cannot leave a mismatched payment", async (t) => {
  await withConnections(t, async ({ admin, a, b, pids }) => {
    await a.query("BEGIN");
    await a.query("SET ROLE service_role");
    await a.query(insertRequestedSql(), insertRequestedParams());

    await b.query("BEGIN");
    await b.query("SET ROLE service_role");
    const update = track(
      b.query("UPDATE public.payments SET amount = 999.00 WHERE id = $1", [IDS.payment]),
    );
    const bState = await untilBlockedOrSettled(admin, pids.b, update.state);

    await a.query("COMMIT");
    const outcome = await outcomeOf(update.promise);
    await b.query(outcome === "accepted" ? "COMMIT" : "ROLLBACK");

    assert.deepEqual(await mismatchedPairs(admin), [], "end state shows a payment that differs from its reversal");
    assert.match(outcome, /immutable money columns/);
    assert.equal(bState, "blocked", "the money update must wait behind the open reversal insert");
  });
});

test("RACE-1 control: a sequential reversal then money update on one payment is refused without blocking", async (t) => {
  await withConnections(t, async ({ admin, a, b }) => {
    await a.query("BEGIN");
    await a.query("SET ROLE service_role");
    await a.query(insertRequestedSql(), insertRequestedParams());
    await a.query("COMMIT");

    await b.query("SET ROLE service_role");
    await assert.rejects(
      b.query("UPDATE public.payments SET amount = 999.00 WHERE id = $1", [IDS.payment]),
      /immutable money columns/,
    );
    assert.deepEqual(await mismatchedPairs(admin), []);
  });
});
