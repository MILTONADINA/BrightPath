import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

/**
 * FR-022 / US-90.13 (BP-BLUEPRINT-0589-001): a correction links to an existing award
 * decision, cannot point at itself, and leaves the original row untouched. Runs in-process (pglite).
 */

const here = dirname(fileURLToPath(import.meta.url));
const migrations = resolve(process.env.MIGRATIONS_DIR ?? join(here, '..'));
const migrationName = '20261110124142_transcript_award_correction_link.sql';

const tenant = '10000000-0000-4000-8000-000000000022';
const student = '30000000-0000-4000-8000-000000000022';

async function setup() {
  const db = new PGlite();
  await db.exec(`
    CREATE TABLE transcript_award_decisions (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL,
      student_id uuid NOT NULL,
      award_code text NOT NULL,
      status text NOT NULL,
      consent text NOT NULL,
      intent_id uuid NOT NULL
    );
  `);
  await db.exec(await readFile(join(migrations, migrationName), 'utf8'));
  return db;
}

test('FR-022 a correction references an existing decision and never itself', async () => {
  const db = await setup();
  const original = await db.query(
    `INSERT INTO transcript_award_decisions (tenant_id, student_id, award_code, status, consent, intent_id)
     VALUES ($1, $2, 'HONOURS-1', 'approved', 'granted', gen_random_uuid()) RETURNING id`,
    [tenant, student],
  );
  const originalId = original.rows[0].id;
  await db.query(
    `INSERT INTO transcript_award_decisions (tenant_id, student_id, award_code, status, consent, intent_id, corrects_decision_id)
     VALUES ($1, $2, 'HONOURS-1', 'withdrawn', 'withdrawn', gen_random_uuid(), $3)`,
    [tenant, student, originalId],
  );
  await assert.rejects(
    db.query(
      `INSERT INTO transcript_award_decisions (id, tenant_id, student_id, award_code, status, consent, intent_id, corrects_decision_id)
       VALUES (gen_random_uuid(), $1, $2, 'HONOURS-1', 'withdrawn', 'withdrawn', gen_random_uuid(), '00000000-0000-4000-8000-000000000000')`,
      [tenant, student],
    ),
  );
  const kept = await db.query(
    `SELECT status, consent FROM transcript_award_decisions WHERE id = $1`,
    [originalId],
  );
  assert.deepEqual(kept.rows[0], { status: 'approved', consent: 'granted' });
  await db.close();
});

test('FR-022 a row cannot correct itself', async () => {
  const db = await setup();
  await assert.rejects(
    db.query(
      `INSERT INTO transcript_award_decisions (id, tenant_id, student_id, award_code, status, consent, intent_id, corrects_decision_id)
       VALUES ('40000000-0000-4000-8000-000000000022', $1, $2, 'HONOURS-1', 'approved', 'granted', gen_random_uuid(), '40000000-0000-4000-8000-000000000022')`,
      [tenant, student],
    ),
    /transcript_award_decisions_corrects_not_self/,
  );
  await db.close();
});
