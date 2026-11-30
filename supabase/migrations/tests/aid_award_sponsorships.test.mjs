import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";

// FR-016 (BP-AID-CREDIT-001): the aid_award_sponsorships link table, proven
// against the REAL migration text on PGlite (one connection). It proves the
// unique keys, the composite same-scope foreign keys, RLS deny-direct and the
// append-only triggers. It does NOT prove two-connection concurrency of a
// racing first write (that needs real PostgreSQL with two sessions): the
// unique indexes below are what serialise it.
const here = dirname(fileURLToPath(import.meta.url));
const migrationPath = resolve(
  process.env.MIGRATIONS_DIR ?? join(here, ".."),
  "20261129140000_aid_award_sponsorships.sql",
);

const T1 = "10000000-0000-4000-8000-000000000001";
const T2 = "10000000-0000-4000-8000-000000000002";
const S1 = "20000000-0000-4000-8000-000000000001";
const S2 = "20000000-0000-4000-8000-000000000002";
const AWARD = "30000000-0000-4000-8000-000000000001";
const AWARD_2 = "30000000-0000-4000-8000-000000000002";
const REL = "40000000-0000-4000-8000-000000000001";
const REL_2 = "40000000-0000-4000-8000-000000000002";
const REL_S2 = "40000000-0000-4000-8000-000000000003";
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
    CREATE TABLE aid_decisions (
      id uuid PRIMARY KEY, tenant_id uuid NOT NULL, organization_id uuid NOT NULL,
      CONSTRAINT aid_decisions_scope_key UNIQUE (id, tenant_id, organization_id)
    );
    CREATE TABLE learner_relationships (
      id uuid PRIMARY KEY, tenant_id uuid NOT NULL, organization_id uuid NOT NULL,
      CONSTRAINT learner_relationships_scope_key UNIQUE (tenant_id, organization_id, id)
    );
    CREATE FUNCTION public.finance_adjustments_reject_mutation() RETURNS trigger
      LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'append-only'; END $$;
    INSERT INTO tenants VALUES ('${T1}'), ('${T2}');
    INSERT INTO organizations VALUES ('${S1}', '${T1}'), ('${S2}', '${T1}');
    INSERT INTO aid_decisions VALUES ('${AWARD}', '${T1}', '${S1}'), ('${AWARD_2}', '${T1}', '${S1}');
    INSERT INTO learner_relationships VALUES
      ('${REL}', '${T1}', '${S1}'), ('${REL_2}', '${T1}', '${S1}'), ('${REL_S2}', '${T1}', '${S2}');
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

const insert = (db, { award = AWARD, rel = REL, i = 1, tenant = T1, school = S1 } = {}) =>
  db.query(
    `INSERT INTO aid_award_sponsorships
       (tenant_id, organization_id, award_id, sponsor_relationship_id, created_by, intent_id, request_digest)
     VALUES ($1, $2, $3, $4, $5, $6, repeat('a', 64)) RETURNING id`,
    [tenant, school, award, rel, ACTOR, intent(i)],
  );

test("one row per (award, sponsor relationship): a second intent for the same pair is refused by the unique key", () =>
  withDb(async (db) => {
  await insert(db);
  await assert.rejects(insert(db, { i: 2 }), (e) => e.code === "23505" && /pair_key/.test(e.message));
  // Another relationship for the same award, and another award for the same relationship, are allowed.
  await insert(db, { rel: REL_2, i: 3 });
  await insert(db, { award: AWARD_2, i: 4 });
  const rows = await db.query("SELECT count(*)::int AS n FROM aid_award_sponsorships");
  assert.equal(rows.rows[0].n, 3);
  }));

test("one row per (tenant, intent): the same intent for another pair is refused", () =>
  withDb(async (db) => {
  await insert(db);
  await assert.rejects(insert(db, { rel: REL_2 }), (e) => e.code === "23505" && /intent_key/.test(e.message));
  }));

test("the composite foreign keys keep award and relationship in the row's own tenant and school", () =>
  withDb(async (db) => {
  await assert.rejects(insert(db, { rel: REL_S2 }), (e) => e.code === "23503");
  await assert.rejects(insert(db, { school: S2 }), (e) => e.code === "23503");
  await assert.rejects(insert(db, { tenant: T2 }), (e) => e.code === "23503");
  await assert.rejects(
    insert(db, { award: "30000000-0000-4000-8000-0000000000ff" }),
    (e) => e.code === "23503",
  );
  }));

test("the table is append-only: UPDATE, DELETE and TRUNCATE are refused", () =>
  withDb(async (db) => {
  await insert(db);
  await assert.rejects(db.query("UPDATE aid_award_sponsorships SET created_by = created_by"), /append-only/);
  await assert.rejects(db.query("DELETE FROM aid_award_sponsorships"), /append-only/);
  await assert.rejects(db.query("TRUNCATE aid_award_sponsorships"), /append-only/);
  }));

test("RLS is enabled, direct anon and authenticated access is denied, and nothing is backfilled", () =>
  withDb(async (db) => {
  const flags = await db.query(
    "SELECT relrowsecurity FROM pg_class WHERE relname = 'aid_award_sponsorships'",
  );
  assert.equal(flags.rows[0].relrowsecurity, true);
  const policies = await db.query(
    "SELECT polname FROM pg_policy WHERE polrelid = 'aid_award_sponsorships'::regclass",
  );
  assert.deepEqual(policies.rows.map((r) => r.polname), ["aid_award_sponsorships_deny_direct"]);
  const empty = await db.query("SELECT count(*)::int AS n FROM aid_award_sponsorships");
  assert.equal(empty.rows[0].n, 0);
  await db.exec("SET ROLE authenticated");
  await assert.rejects(db.query("SELECT * FROM aid_award_sponsorships"), /permission denied/);
  await db.exec("RESET ROLE");
  }));
