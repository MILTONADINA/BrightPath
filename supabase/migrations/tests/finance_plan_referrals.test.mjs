import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";

// FR-026 (BP-FINANCE-PAYMENT-PLAN-001): the finance_plan_referrals and
// finance_plan_referral_revocations tables, proven against the REAL migration
// text on PGlite (one connection): the composite same-scope foreign keys, the
// unique keys (one revocation per referral), the check constraints, the
// append-only triggers and RLS deny-direct. It does NOT prove two-connection
// concurrency of a racing first write (needs real PostgreSQL with two
// sessions): the unique indexes below are what serialise it.
const here = dirname(fileURLToPath(import.meta.url));
const migrationPath = resolve(
  process.env.MIGRATIONS_DIR ?? join(here, ".."),
  "20261129130000_finance_plan_referrals.sql",
);

const T1 = "10000000-0000-4000-8000-000000000001";
const T2 = "10000000-0000-4000-8000-000000000002";
const S1 = "20000000-0000-4000-8000-000000000001";
const S2 = "20000000-0000-4000-8000-000000000002";
const PLAN = "30000000-0000-4000-8000-000000000001";
const PLAN_2 = "30000000-0000-4000-8000-000000000002";
const RECIPIENT = "40000000-0000-4000-8000-000000000001";
const ACTOR = "50000000-0000-4000-8000-000000000001";
const intent = (n) => `60000000-0000-4000-8000-00000000000${n}`;

async function setup() {
  const db = new PGlite();
  await db.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role;
    CREATE TABLE tenants (id uuid PRIMARY KEY);
    CREATE TABLE organizations (id uuid PRIMARY KEY, tenant_id uuid NOT NULL);
    CREATE TABLE finance_plan_agreements (
      id uuid PRIMARY KEY, tenant_id uuid NOT NULL, organization_id uuid NOT NULL,
      CONSTRAINT finance_plan_agreements_scope_key UNIQUE (id, tenant_id, organization_id)
    );
    CREATE FUNCTION public.finance_adjustments_reject_mutation() RETURNS trigger
      LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'append-only'; END $$;
    INSERT INTO tenants VALUES ('${T1}'), ('${T2}');
    INSERT INTO organizations VALUES ('${S1}', '${T1}'), ('${S2}', '${T1}');
    INSERT INTO finance_plan_agreements VALUES ('${PLAN}', '${T1}', '${S1}'), ('${PLAN_2}', '${T1}', '${S1}');
  `);
  await db.exec(await readFile(migrationPath, "utf8"));
  return db;
}

async function withDb(run) {
  const db = await setup();
  try {
    await run(db);
  } finally {
    await db.close();
  }
}

const referral = (
  db,
  { plan = PLAN, i = 1, tenant = T1, school = S1, purpose = "support", recipient = RECIPIENT, by = ACTOR } = {},
) =>
  db.query(
    `INSERT INTO finance_plan_referrals
       (tenant_id, organization_id, agreement_id, purpose, recipient_id, authority_capability,
        authorised_by, intent_id, request_digest)
     VALUES ($1, $2, $3, $4, $5, 'finance.plan.agree', $6, $7, repeat('a', 64)) RETURNING id`,
    [tenant, school, plan, purpose, recipient, by, intent(i)],
  );

const revocation = (db, id, { i = 1, tenant = T1, school = S1 } = {}) =>
  db.query(
    `INSERT INTO finance_plan_referral_revocations
       (tenant_id, organization_id, referral_id, revoked_by, intent_id, request_digest)
     VALUES ($1, $2, $3, $4, $5, repeat('b', 64)) RETURNING id`,
    [tenant, school, id, ACTOR, intent(i)],
  );

test("a referral in another school, another tenant or of an unknown plan is refused by the composite foreign key", () =>
  withDb(async (db) => {
    await referral(db);
    await assert.rejects(referral(db, { school: S2, i: 2 }), (e) => e.code === "23503");
    await assert.rejects(referral(db, { tenant: T2, i: 3 }), (e) => e.code === "23503");
    await assert.rejects(
      referral(db, { plan: "30000000-0000-4000-8000-0000000000ff", i: 4 }),
      (e) => e.code === "23503",
    );
    const rows = await db.query("SELECT count(*)::int AS n FROM finance_plan_referrals");
    assert.equal(rows.rows[0].n, 1);
  }));

test("a revocation in another school or tenant than its referral is refused by the composite foreign key", () =>
  withDb(async (db) => {
    const { id } = (await referral(db)).rows[0];
    await assert.rejects(revocation(db, id, { school: S2 }), (e) => e.code === "23503");
    await assert.rejects(revocation(db, id, { tenant: T2 }), (e) => e.code === "23503");
    await assert.rejects(
      revocation(db, "70000000-0000-4000-8000-0000000000ff"),
      (e) => e.code === "23503",
    );
    const rows = await db.query("SELECT count(*)::int AS n FROM finance_plan_referral_revocations");
    assert.equal(rows.rows[0].n, 0);
  }));

test("one revocation per referral: a second one, under any intent, is refused by the unique key", () =>
  withDb(async (db) => {
    const { id } = (await referral(db)).rows[0];
    await revocation(db, id, { i: 2 });
    await assert.rejects(
      revocation(db, id, { i: 3 }),
      (e) => e.code === "23505" && /referral_key/.test(e.message),
    );
    // Another referral of the same plan to the same recipient is its own fact and revokes on its own.
    const other = (await referral(db, { i: 4 })).rows[0].id;
    await revocation(db, other, { i: 5 });
    const rows = await db.query("SELECT count(*)::int AS n FROM finance_plan_referral_revocations");
    assert.equal(rows.rows[0].n, 2);
  }));

test("one fact per (tenant, intent): a replayed intent is refused on both tables", () =>
  withDb(async (db) => {
    const { id } = (await referral(db)).rows[0];
    await assert.rejects(
      referral(db, { plan: PLAN_2 }),
      (e) => e.code === "23505" && /intent_key/.test(e.message),
    );
    const other = (await referral(db, { plan: PLAN_2, i: 2 })).rows[0].id;
    await revocation(db, id, { i: 3 });
    await assert.rejects(
      revocation(db, other, { i: 3 }),
      (e) => e.code === "23505" && /intent_key/.test(e.message),
    );
  }));

test("the purpose is a closed set and the recipient is never the authorising actor", () =>
  withDb(async (db) => {
    await referral(db, { purpose: "aid" });
    await assert.rejects(referral(db, { purpose: "other", i: 2 }), (e) => e.code === "23514");
    await assert.rejects(referral(db, { recipient: ACTOR, i: 3 }), (e) => e.code === "23514");
  }));

test("both tables are append-only: UPDATE and DELETE are refused", () =>
  withDb(async (db) => {
    const { id } = (await referral(db)).rows[0];
    await revocation(db, id, { i: 2 });
    for (const table of ["finance_plan_referrals", "finance_plan_referral_revocations"]) {
      await assert.rejects(db.query(`UPDATE ${table} SET created_at = created_at`), /append-only/);
      await assert.rejects(db.query(`DELETE FROM ${table}`), /append-only/);
      const rows = await db.query(`SELECT count(*)::int AS n FROM ${table}`);
      assert.equal(rows.rows[0].n, 1);
    }
  }));

// PostgreSQL refuses TRUNCATE of a referenced table before any trigger runs, and
// TRUNCATE ... CASCADE would also fire the other table's trigger and hide a
// missing one. So each table's own TRUNCATE trigger is proven with the
// referencing foreign key removed (the table is then truncatable but for the
// trigger), one database per table.
test("TRUNCATE of each table is refused by its own trigger", async () => {
  for (const [table, dropFrom, constraint] of [
    ["finance_plan_referral_revocations", null, null],
    ["finance_plan_referrals", "finance_plan_referral_revocations", "finance_plan_referral_revocations_referral_fkey"],
  ]) {
    await withDb(async (db) => {
      const { id } = (await referral(db)).rows[0];
      await revocation(db, id, { i: 2 });
      if (dropFrom) await db.exec(`ALTER TABLE ${dropFrom} DROP CONSTRAINT ${constraint}`);
      await assert.rejects(db.query(`TRUNCATE ${table}`), /append-only/, table);
      const rows = await db.query(`SELECT count(*)::int AS n FROM ${table}`);
      assert.equal(rows.rows[0].n, 1);
    });
  }
});

test("RLS is enabled on both tables with one deny-direct policy, and anon and authenticated are refused", () =>
  withDb(async (db) => {
    for (const table of ["finance_plan_referrals", "finance_plan_referral_revocations"]) {
      const flags = await db.query("SELECT relrowsecurity FROM pg_class WHERE relname = $1", [table]);
      assert.equal(flags.rows[0].relrowsecurity, true, table);
      const policies = await db.query(
        "SELECT polname FROM pg_policy WHERE polrelid = $1::regclass",
        [table],
      );
      assert.deepEqual(policies.rows.map((r) => r.polname), [`${table}_deny_direct`]);
      for (const role of ["anon", "authenticated"]) {
        await db.exec(`SET ROLE ${role}`);
        await assert.rejects(db.query(`SELECT * FROM ${table}`), /permission denied/);
        await db.exec("RESET ROLE");
      }
      const empty = await db.query(`SELECT count(*)::int AS n FROM ${table}`);
      assert.equal(empty.rows[0].n, 0);
    }
  }));
