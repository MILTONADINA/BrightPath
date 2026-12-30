import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";

// FR-016 (BP-AID-CREDIT-001): the aid_award_sponsorship_revocations table,
// proven against the REAL migrations on PGlite (one connection): the sponsor
// link migration, then the revocation migration. It proves the composite
// same-scope foreign key, one revocation per link, the unique intent, the
// append-only triggers and RLS deny-direct. It does NOT prove two-connection
// concurrency of a racing first write (needs real PostgreSQL with two
// sessions): the unique indexes below are what serialise it.
const here = dirname(fileURLToPath(import.meta.url));
const dir = resolve(process.env.MIGRATIONS_DIR ?? join(here, ".."));

const T1 = "10000000-0000-4000-8000-000000000001";
const T2 = "10000000-0000-4000-8000-000000000002";
const S1 = "20000000-0000-4000-8000-000000000001";
const S2 = "20000000-0000-4000-8000-000000000002";
const AWARD = "30000000-0000-4000-8000-000000000001";
const REL = "40000000-0000-4000-8000-000000000001";
const REL_2 = "40000000-0000-4000-8000-000000000002";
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
    INSERT INTO aid_decisions VALUES ('${AWARD}', '${T1}', '${S1}');
    INSERT INTO learner_relationships VALUES ('${REL}', '${T1}', '${S1}'), ('${REL_2}', '${T1}', '${S1}');
  `);
  for (const name of [
    "20261129140000_aid_award_sponsorships.sql",
    "20261129180000_aid_award_sponsorship_revocations.sql",
  ]) {
    await db.exec(await readFile(join(dir, name), "utf8"));
  }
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

const link = (db, { rel = REL, i = 1 } = {}) =>
  db.query(
    `INSERT INTO aid_award_sponsorships
       (tenant_id, organization_id, award_id, sponsor_relationship_id, created_by, intent_id, request_digest)
     VALUES ($1, $2, $3, $4, $5, $6, repeat('a', 64)) RETURNING id`,
    [T1, S1, AWARD, rel, ACTOR, intent(i)],
  );

const revoke = (db, id, { i = 5, tenant = T1, school = S1 } = {}) =>
  db.query(
    `INSERT INTO aid_award_sponsorship_revocations
       (tenant_id, organization_id, sponsorship_id, revoked_by, intent_id, request_digest)
     VALUES ($1, $2, $3, $4, $5, repeat('b', 64)) RETURNING id`,
    [tenant, school, id, ACTOR, intent(i)],
  );

const count = async (db, table) =>
  (await db.query(`SELECT count(*)::int AS n FROM ${table}`)).rows[0].n;

test("a revocation in another school or tenant than its link, or of an unknown link, is refused by the composite foreign key", () =>
  withDb(async (db) => {
    const { id } = (await link(db)).rows[0];
    await assert.rejects(revoke(db, id, { school: S2 }), (e) => e.code === "23503");
    await assert.rejects(revoke(db, id, { tenant: T2 }), (e) => e.code === "23503");
    await assert.rejects(
      revoke(db, "70000000-0000-4000-8000-0000000000ff"),
      (e) => e.code === "23503",
    );
    assert.equal(await count(db, "aid_award_sponsorship_revocations"), 0);
    await revoke(db, id);
    assert.equal(await count(db, "aid_award_sponsorship_revocations"), 1);
  }));

test("one revocation per link: a second one, under any intent, is refused; another link revokes on its own", () =>
  withDb(async (db) => {
    const first = (await link(db)).rows[0].id;
    const second = (await link(db, { rel: REL_2, i: 2 })).rows[0].id;
    await revoke(db, first, { i: 5 });
    await assert.rejects(
      revoke(db, first, { i: 6 }),
      (e) => e.code === "23505" && /sponsorship_key/.test(e.message),
    );
    await revoke(db, second, { i: 7 });
    assert.equal(await count(db, "aid_award_sponsorship_revocations"), 2);
  }));

test("one revocation per (tenant, intent): the same intent for another link is refused", () =>
  withDb(async (db) => {
    const first = (await link(db)).rows[0].id;
    const second = (await link(db, { rel: REL_2, i: 2 })).rows[0].id;
    await revoke(db, first, { i: 5 });
    await assert.rejects(
      revoke(db, second, { i: 5 }),
      (e) => e.code === "23505" && /intent_key/.test(e.message),
    );
  }));

test("the revocation table is append-only and a revoked link row stays untouched and append-only", () =>
  withDb(async (db) => {
    const { id } = (await link(db)).rows[0];
    await revoke(db, id);
    const table = "aid_award_sponsorship_revocations";
    await assert.rejects(db.query(`UPDATE ${table} SET created_at = created_at`), /append-only/);
    await assert.rejects(db.query(`DELETE FROM ${table}`), /append-only/);
    await assert.rejects(db.query(`TRUNCATE ${table}`), /append-only/);
    // The link row cannot be deleted while its revocation exists, and is never rewritten.
    await assert.rejects(db.query("DELETE FROM aid_award_sponsorships"), /append-only/);
    await assert.rejects(db.query("UPDATE aid_award_sponsorships SET created_by = created_by"), /append-only/);
    assert.equal(await count(db, table), 1);
    assert.equal(await count(db, "aid_award_sponsorships"), 1);
  }));

test("RLS is enabled with one deny-direct policy, anon and authenticated are refused, and nothing is backfilled", () =>
  withDb(async (db) => {
    const table = "aid_award_sponsorship_revocations";
    const flags = await db.query("SELECT relrowsecurity FROM pg_class WHERE relname = $1", [table]);
    assert.equal(flags.rows[0].relrowsecurity, true);
    const policies = await db.query("SELECT polname FROM pg_policy WHERE polrelid = $1::regclass", [table]);
    assert.deepEqual(policies.rows.map((r) => r.polname), [`${table}_deny_direct`]);
    assert.equal(await count(db, table), 0);
    for (const role of ["anon", "authenticated"]) {
      await db.exec(`SET ROLE ${role}`);
      await assert.rejects(db.query(`SELECT * FROM ${table}`), /permission denied/);
      await db.exec("RESET ROLE");
    }
  }));
