import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

/**
 * FR-021 / US-90.11 (BP-BLUEPRINT-0589-001): award rules and award projections are closed
 * on every element, append-only, unique per tenant intent, and deny direct client access.
 * A projection may be published only as recognised for the rule's audience. Runs in-process.
 */

const here = dirname(fileURLToPath(import.meta.url));
const migrations = resolve(process.env.MIGRATIONS_DIR ?? join(here, '..'));
const migrationName = '20261110162201_transcript_award_rules.sql';

const tenant = '10000000-0000-4000-8000-000000000021';
const student = '20000000-0000-4000-8000-000000000021';
const user = '50000000-0000-4000-8000-000000000021';
const decision = '60000000-0000-4000-8000-000000000021';

async function setup() {
  const db = new PGlite();
  await db.exec(`
    CREATE TABLE tenants (id uuid PRIMARY KEY);
    CREATE TABLE users (id uuid PRIMARY KEY);
    CREATE TABLE students (id uuid PRIMARY KEY);
    CREATE TABLE transcript_award_decisions (id uuid PRIMARY KEY);
    DO $$ BEGIN CREATE ROLE anon; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    DO $$ BEGIN CREATE ROLE authenticated; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    INSERT INTO tenants VALUES ('${tenant}');
    INSERT INTO users VALUES ('${user}');
    INSERT INTO students VALUES ('${student}');
    INSERT INTO transcript_award_decisions VALUES ('${decision}');
  `);
  await db.exec(await readFile(join(migrations, migrationName), 'utf8'));
  return db;
}

const RULE_ELEMENTS = {
  eligibility: 'approved_award_decision',
  exclusions: 'withdrawn_or_pending',
  ties: 'not_ranked',
  correction: 'linked_correction',
  consent: 'granted_required',
  audience: 'issuer_transcript',
  publication: 'on_approved_decision',
};

const insertRule = (db, over = {}, version = 1) => {
  const el = { ...RULE_ELEMENTS, ...over };
  return db.query(
    `INSERT INTO transcript_award_rules
       (tenant_id, award_code, rule_version_no, intent_id, eligibility, exclusions,
        ties, correction, consent, audience, publication, approved_by)
     VALUES ($1, 'honours', $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
    [
      tenant,
      version,
      crypto.randomUUID(),
      el.eligibility,
      el.exclusions,
      el.ties,
      el.correction,
      el.consent,
      el.audience,
      el.publication,
      user,
    ],
  );
};

const insertProjection = (db, over = {}) => {
  const row = {
    outcome: 'recognised',
    withheld_reason: null,
    published: true,
    ...over,
  };
  return db.query(
    `INSERT INTO transcript_award_projections
       (tenant_id, student_id, award_code, projection_no, intent_id, rule_version_no,
        decision_id, outcome, withheld_reason, audience, published, created_by)
     VALUES ($1, $2, 'honours', 1, $3, 1, $4, $5, $6, 'issuer_transcript', $7, $8)`,
    [
      tenant,
      student,
      crypto.randomUUID(),
      decision,
      row.outcome,
      row.withheld_reason,
      row.published,
      user,
    ],
  );
};

test('FR-021 every rule element is a closed value: an unknown element is refused', async () => {
  const db = await setup();
  await insertRule(db);
  await assert.rejects(insertRule(db, { eligibility: 'gpa_threshold' }, 2));
  await assert.rejects(insertRule(db, { audience: 'public_web' }, 3));
  await assert.rejects(insertRule(db, { consent: 'implied' }, 4));
  await db.close();
});

test('FR-021 a projection is recognised only with a published row, and withheld only unpublished', async () => {
  const db = await setup();
  await insertRule(db);
  await insertProjection(db);
  await assert.rejects(
    insertProjection(db, {
      outcome: 'recognised',
      published: false,
      withheld_reason: null,
    }),
  );
  await assert.rejects(
    insertProjection(db, {
      outcome: 'withheld',
      published: true,
      withheld_reason: 'no_approved_award',
    }),
  );
  await db.close();
});

test('FR-021 rules and projections are append-only: updates and deletes are refused', async () => {
  const db = await setup();
  await insertRule(db);
  await insertProjection(db);
  await assert.rejects(
    db.query(`UPDATE transcript_award_rules SET audience = 'issuer_transcript'`),
    /append-only/,
  );
  await assert.rejects(
    db.query(`DELETE FROM transcript_award_projections`),
    /append-only/,
  );
  await db.close();
});

test('FR-021 one rule version per award per tenant; RLS on and client roles denied', async () => {
  const db = await setup();
  await insertRule(db);
  await assert.rejects(insertRule(db, {}, 1));
  const rls = await db.query(`
    SELECT relname, relrowsecurity FROM pg_class
    WHERE relname IN ('transcript_award_rules', 'transcript_award_projections')
    ORDER BY relname`);
  assert.deepEqual(
    rls.rows.map((row) => row.relrowsecurity),
    [true, true],
  );
  const grants = await db.query(`
    SELECT count(*)::int AS n FROM information_schema.role_table_grants
    WHERE table_name IN ('transcript_award_rules', 'transcript_award_projections')
      AND grantee IN ('anon', 'authenticated')`);
  assert.equal(grants.rows[0].n, 0);
  await db.close();
});
