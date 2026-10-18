import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrations = resolve(process.env.MIGRATIONS_DIR ?? join(here, '..'));
const migrationName = '20260817032000_w011_medical_encryption_envelopes.sql';

async function setup() {
  const db = new PGlite();
  await db.exec(`
    CREATE TABLE student_medical_records (
      id text PRIMARY KEY,
      blood_group text,
      genotype text,
      known_allergies text,
      current_medications text,
      medical_conditions text,
      disabilities text,
      immunization_status jsonb,
      insurance_provider varchar(255),
      insurance_policy_number text,
      emergency_medical_contact varchar(255),
      special_dietary_requirements text
    );
    INSERT INTO student_medical_records VALUES (
      'legacy-medical-W011', 'legacy-cipher-W011', NULL, NULL, NULL,
      'condition-plaintext-W011', 'disability-plaintext-W011',
      '{"vaccine":"MMR-W011","complete":false}',
      'provider-plaintext-W011', NULL, 'contact-plaintext-W011',
      'diet-plaintext-W011'
    );
  `);
  const sql = await readFile(join(migrations, migrationName), 'utf8');
  await db.exec(sql);
  return { db, sql };
}

test('W011 marks every retained legacy medical value for blocking app backfill', async () => {
  const { db, sql } = await setup();
  try {
    const result = await db.query(`
      SELECT id, blood_group, medical_conditions, disabilities,
        immunization_status #>> '{}' AS immunization_status,
        insurance_provider, emergency_medical_contact,
        special_dietary_requirements, encryption_version
      FROM student_medical_records
    `);
    assert.equal(result.rows.length, 1);
    assert.deepEqual(result.rows[0], {
      id: 'legacy-medical-W011',
      blood_group: 'bplegacy:v0:s:legacy-cipher-W011',
      medical_conditions: 'bpplain:v0:s:condition-plaintext-W011',
      disabilities: 'bpplain:v0:s:disability-plaintext-W011',
      immunization_status:
        'bpplain:v0:j:{"vaccine": "MMR-W011", "complete": false}',
      insurance_provider: 'bpplain:v0:s:provider-plaintext-W011',
      emergency_medical_contact: 'bpplain:v0:s:contact-plaintext-W011',
      special_dietary_requirements: 'bpplain:v0:s:diet-plaintext-W011',
      encryption_version: 0,
    });

    await db.exec(sql);
    const replayed = await db.query(`
      SELECT blood_group, medical_conditions FROM student_medical_records
    `);
    assert.deepEqual(replayed.rows[0], {
      blood_group: 'bplegacy:v0:s:legacy-cipher-W011',
      medical_conditions: 'bpplain:v0:s:condition-plaintext-W011',
    });
  } finally {
    await db.close();
  }
});

test('W011 widens encrypted contact/provider columns and bounds envelope versions', async () => {
  const { db } = await setup();
  try {
    const columns = await db.query(`
      SELECT column_name, data_type
      FROM information_schema.columns
      WHERE table_name = 'student_medical_records'
        AND column_name IN ('insurance_provider', 'emergency_medical_contact')
      ORDER BY column_name
    `);
    assert.equal(columns.rows.length, 2);
    assert.deepEqual(columns.rows, [
      { column_name: 'emergency_medical_contact', data_type: 'text' },
      { column_name: 'insurance_provider', data_type: 'text' },
    ]);
    await db.exec(`
      UPDATE student_medical_records SET encryption_version = 1
      WHERE id = 'legacy-medical-W011'
    `);
    await assert.rejects(
      db.exec(`
        UPDATE student_medical_records SET encryption_version = 2
        WHERE id = 'legacy-medical-W011'
      `),
      (error) => error.code === '23514',
    );
    const retained = await db.query(
      "SELECT encryption_version FROM student_medical_records WHERE id = 'legacy-medical-W011'",
    );
    assert.equal(retained.rows[0].encryption_version, 1);
  } finally {
    await db.close();
  }
});
