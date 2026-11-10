import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";

// BP-FIN-MANUAL-SETTLEMENT-001: the reference uniqueness key and format check are
// enforced in PostgreSQL, independent of the application. Runs in-process (no stack).
const here = dirname(fileURLToPath(import.meta.url));
const migrationPath = resolve(
  process.env.MIGRATIONS_DIR ?? join(here, ".."),
  "20261110140000_manual_settlement_source_reference.sql",
);

const IDS = {
  tenant: "10000000-0000-0000-0000-000000000001",
  otherTenant: "10000000-0000-0000-0000-000000000002",
  orgA: "20000000-0000-0000-0000-000000000001",
  orgB: "20000000-0000-0000-0000-000000000002",
};

async function setup(t) {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`
    CREATE TABLE public.tenants (id UUID PRIMARY KEY);
    CREATE TABLE public.organizations (id UUID PRIMARY KEY);
    CREATE TABLE public.payments (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id UUID NOT NULL REFERENCES public.tenants(id),
      organization_id UUID REFERENCES public.organizations(id),
      payment_method VARCHAR(50) NOT NULL,
      payment_reference VARCHAR(255)
    );
    INSERT INTO public.tenants VALUES ('${IDS.tenant}'), ('${IDS.otherTenant}');
    INSERT INTO public.organizations VALUES ('${IDS.orgA}'), ('${IDS.orgB}');
    INSERT INTO public.payments (tenant_id, organization_id, payment_method, payment_reference)
      VALUES ('${IDS.tenant}', '${IDS.orgA}', 'cash', 'legacy-row');
  `);
  await db.exec(await readFile(migrationPath, "utf8"));
  return db;
}

function insert(db, { tenant = IDS.tenant, org = IDS.orgA, method = "cash", ref }) {
  return db.query(
    `INSERT INTO public.payments (tenant_id, organization_id, payment_method, source_reference)
     VALUES ($1, $2, $3, $4)`,
    [tenant, org, method, ref],
  );
}

test("adds the captured date and evidence columns and keeps existing rows", async (t) => {
  const db = await setup(t);
  const columns = await db.query(
    `SELECT column_name FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'payments'
       AND column_name IN ('source_reference', 'captured_date', 'evidence_reference')`,
  );
  assert.deepEqual(columns.rows.map((row) => row.column_name).sort(), [
    "captured_date",
    "evidence_reference",
    "source_reference",
  ]);
  const legacy = await db.query(
    `SELECT source_reference FROM public.payments WHERE payment_reference = 'legacy-row'`,
  );
  assert.equal(legacy.rows[0].source_reference, null);
});

test("refuses a reused reference for the same tenant, school and method", async (t) => {
  const db = await setup(t);
  await insert(db, { ref: "RCPT-2026-0001" });
  await assert.rejects(insert(db, { ref: "RCPT-2026-0001" }), (error) => error.code === "23505");
});

test("keeps cash and bank references in separate namespaces", async (t) => {
  const db = await setup(t);
  await insert(db, { ref: "REF-SHARED-01", method: "cash" });
  await insert(db, { ref: "REF-SHARED-01", method: "bank_transfer" });
  const count = await db.query(`SELECT count(*)::int AS n FROM public.payments WHERE source_reference = 'REF-SHARED-01'`);
  assert.equal(count.rows[0].n, 2);
});

test("allows the same reference at another school or tenant", async (t) => {
  const db = await setup(t);
  await insert(db, { ref: "REF-SCOPE-0001", org: IDS.orgA });
  await insert(db, { ref: "REF-SCOPE-0001", org: IDS.orgB });
  await insert(db, { ref: "REF-SCOPE-0001", tenant: IDS.otherTenant, org: null });
  const count = await db.query(`SELECT count(*)::int AS n FROM public.payments WHERE source_reference = 'REF-SCOPE-0001'`);
  assert.equal(count.rows[0].n, 3);
});

test("refuses a malformed reference at the database", async (t) => {
  const db = await setup(t);
  await assert.rejects(insert(db, { ref: "BANK REF 1" }), (error) => error.code === "23514");
  await assert.rejects(insert(db, { ref: "x" }), (error) => error.code === "23514");
});

test("leaves payments without a source reference unconstrained", async (t) => {
  const db = await setup(t);
  await insert(db, { ref: null });
  await insert(db, { ref: null });
  const count = await db.query(`SELECT count(*)::int AS n FROM public.payments WHERE source_reference IS NULL`);
  assert.equal(count.rows[0].n, 3);
});
