import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";

// BP-ACADEMIC-SUBJECT-001 / BP-GLOBAL-AC-006: the academic_subject_versions
// effective window, proven against the REAL migrations on PGlite. It applies the
// subject-version migration (20261110124451_24_locale_policy.sql) to stub
// tenants and organizations, seeds legacy rows whose created_at falls on a
// different calendar day in UTC than in the tenant's zone, then applies the
// effective-date migration. It proves the backfill uses the tenant timezone, a
// superseded version ends where its successor starts, an archived legacy version
// is not in force on any date, the widened append-only guard allows only the
// close transition, the window check holds, and RLS stays enabled.
// Not proven here: two-connection concurrency (needs real PostgreSQL).
const here = dirname(fileURLToPath(import.meta.url));
const dir = resolve(process.env.MIGRATIONS_DIR ?? join(here, ".."));

const T_NBO = "10000000-0000-4000-8000-000000000001"; // Africa/Nairobi, UTC+3
const T_BOG = "10000000-0000-4000-8000-000000000002"; // America/Bogota, UTC-5
const O_NBO = "20000000-0000-4000-8000-000000000001";
const O_BOG = "20000000-0000-4000-8000-000000000002";
const VARIANT = "30000000-0000-4000-8000-000000000001";
const ACTOR = "40000000-0000-4000-8000-000000000001";
const K1 = "50000000-0000-4000-8000-000000000001";
const K2 = "50000000-0000-4000-8000-000000000002";
const S1 = "60000000-0000-4000-8000-000000000001"; // NBO v1, superseded
const S2 = "60000000-0000-4000-8000-000000000002"; // NBO v2, active
const B1 = "60000000-0000-4000-8000-000000000003"; // BOG v1, archived, audit row
const N2 = "60000000-0000-4000-8000-000000000004"; // NBO archived, no audit row
const N3 = "60000000-0000-4000-8000-000000000005"; // NBO archived, archived on its start day
const K3 = "50000000-0000-4000-8000-000000000003";
const K4 = "50000000-0000-4000-8000-000000000004";

const LOCALE = "20261110124451_24_locale_policy.sql";
const EFFECTIVE = "20261130200500_academic_subject_version_effective_dates.sql";

async function seeded() {
  const db = new PGlite();
  await db.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role;
    CREATE TABLE tenants (
      id uuid PRIMARY KEY,
      timezone varchar(100) NOT NULL DEFAULT 'Africa/Nairobi'
    );
    CREATE TABLE organizations (
      id uuid PRIMARY KEY,
      tenant_id uuid NOT NULL REFERENCES tenants(id),
      CONSTRAINT organizations_tenant_id_key UNIQUE (tenant_id, id)
    );
    CREATE TABLE audit_logs (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid,
      action varchar(255) NOT NULL,
      resource_type varchar(100) NOT NULL,
      resource_id uuid,
      created_at timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    INSERT INTO tenants (id, timezone) VALUES
      ('${T_NBO}', 'Africa/Nairobi'), ('${T_BOG}', 'America/Bogota');
    INSERT INTO organizations (id, tenant_id) VALUES
      ('${O_NBO}', '${T_NBO}'), ('${O_BOG}', '${T_BOG}');
  `);
  await db.exec(await readFile(join(dir, LOCALE), "utf8"));
  await db.exec(`
    INSERT INTO institution_schema_variants (id, kind, code, name, version, institution_types, status, admitted_by_decision)
      VALUES ('${VARIANT}', 'curriculum', 'SCHOOL-OWN', 'School own', '1', ARRAY['primary_school'], 'admitted', 'LB-07-ACADEMIC');
  `);
  return db;
}

// created_at values are chosen so the UTC calendar date differs from the tenant's:
// 22:30 UTC is 01:30 the next day in Nairobi; 03:00 UTC is 22:00 the day before in Bogota.
async function seedLegacy(db) {
  await db.exec(`
    INSERT INTO academic_subject_versions
      (id, tenant_id, organization_id, subject_key, code, code_normalized, name, name_normalized,
       curriculum_version, schema_variant_id, status, version_no, prior_version_id, created_by, created_at)
    VALUES
      ('${S1}', '${T_NBO}', '${O_NBO}', '${K1}', 'MATH', 'math', 'Maths', 'maths', '2026', '${VARIANT}',
        'superseded', 1, NULL, '${ACTOR}', '2026-11-10T22:30:00Z'),
      ('${S2}', '${T_NBO}', '${O_NBO}', '${K1}', 'MATH', 'math', 'Maths II', 'maths ii', '2027', '${VARIANT}',
        'active', 2, '${S1}', '${ACTOR}', '2026-11-20T10:00:00Z'),
      ('${B1}', '${T_BOG}', '${O_BOG}', '${K2}', 'BIO', 'bio', 'Biology', 'biology', '2026', '${VARIANT}',
        'archived', 1, NULL, '${ACTOR}', '2026-11-11T03:00:00Z'),
      ('${N2}', '${T_NBO}', '${O_NBO}', '${K3}', 'ENG', 'eng', 'English', 'english', '2026', '${VARIANT}',
        'archived', 1, NULL, '${ACTOR}', '2026-11-12T10:00:00Z'),
      ('${N3}', '${T_NBO}', '${O_NBO}', '${K4}', 'CHEM', 'chem', 'Chemistry', 'chemistry', '2026', '${VARIANT}',
        'archived', 1, NULL, '${ACTOR}', '2026-11-12T08:00:00Z');
    -- The archive action is recorded in audit_logs with the subject version id as
    -- resource_id. The B1 created row is earlier and is a different action: it must not be used.
    INSERT INTO audit_logs (tenant_id, action, resource_type, resource_id, created_at) VALUES
      ('${T_BOG}', 'academic.subject.created', 'academic_subject_version', '${B1}', '2026-11-01T00:00:00Z'),
      ('${T_BOG}', 'academic.subject.archived', 'academic_subject_version', '${B1}', '2026-11-14T03:00:00Z'),
      ('${T_NBO}', 'academic.subject.archived', 'academic_subject_version', '${N3}', '2026-11-12T09:00:00Z');
  `);
}

async function migrated() {
  const db = await seeded();
  await seedLegacy(db);
  await db.exec(await readFile(join(dir, EFFECTIVE), "utf8"));
  return db;
}

async function refusedWith(db, sql, pattern) {
  await assert.rejects(db.exec(sql), pattern);
}

test("[BP-GLOBAL-AC-006 BP-ACADEMIC-SUBJECT-001] backfill sets effective_from to the calendar date in the tenant's timezone, not UTC", async () => {
  const db = await migrated();
  const rows = (
    await db.query(
      "SELECT id, effective_from::text AS effective_from, effective_to::text AS effective_to FROM academic_subject_versions ORDER BY id",
    )
  ).rows;
  const byId = Object.fromEntries(rows.map((r) => [r.id, r]));
  // Nairobi: 2026-11-10 22:30 UTC is 2026-11-11 locally (UTC date would be 11-10).
  assert.equal(byId[S1].effective_from, "2026-11-11");
  // Bogota: 2026-11-11 03:00 UTC is 2026-11-10 locally (UTC date would be 11-11).
  assert.equal(byId[B1].effective_from, "2026-11-10");
  assert.equal(byId[S2].effective_from, "2026-11-20");
  await db.close();
});

test("[BP-GLOBAL-AC-006 BP-ACADEMIC-SUBJECT-001] a superseded version ends where its successor starts; the open version has no end; an archived legacy version ends on its archive school date", async () => {
  const db = await migrated();
  const rows = (
    await db.query(
      "SELECT id, effective_to::text AS effective_to FROM academic_subject_versions ORDER BY id",
    )
  ).rows;
  const byId = Object.fromEntries(rows.map((r) => [r.id, r]));
  assert.equal(byId[S1].effective_to, "2026-11-20");
  assert.equal(byId[S2].effective_to, null);
  // Archived at 2026-11-14 03:00 UTC: 2026-11-13 22:00 in Bogota (UTC date would be 11-14).
  assert.equal(byId[B1].effective_to, "2026-11-13");
  await db.close();
});

test("[BP-GLOBAL-AC-006 BP-ACADEMIC-SUBJECT-001] an archived legacy version with no archive record or no end after its start keeps no end date, so no empty window is written", async () => {
  const db = await migrated();
  // N2 has no archive audit row. N3 was archived on its own start day, so the
  // derived end is not after the start and is not written.
  const rows = (
    await db.query(
      "SELECT id, effective_to::text AS effective_to FROM academic_subject_versions WHERE id IN ($1, $2) ORDER BY id",
      [N2, N3],
    )
  ).rows;
  assert.deepEqual(rows, [
    { id: N2, effective_to: null },
    { id: N3, effective_to: null },
  ]);
  // Listing query: archived rows with no recorded end date (these are not in force on any date).
  const unknownEnd = (
    await db.query(
      "SELECT id FROM academic_subject_versions WHERE status <> 'active' AND effective_to IS NULL ORDER BY id",
    )
  ).rows.map((r) => r.id);
  assert.deepEqual(unknownEnd, [N2, N3].sort());
  await db.close();
});

test("[BP-GLOBAL-AC-006 BP-ACADEMIC-SUBJECT-001] after the migration the append-only guard allows only an active version closing with an end date", async () => {
  const db = await migrated();
  // Closing an active version with an end date: the one allowed transition.
  await db.exec(
    `UPDATE academic_subject_versions SET status = 'archived', effective_to = '2027-03-01' WHERE id = '${S2}';`,
  );
  const closed = (
    await db.query(
      `SELECT status, effective_to::text AS effective_to FROM academic_subject_versions WHERE id = '${S2}'`,
    )
  ).rows[0];
  assert.deepEqual(closed, { status: "archived", effective_to: "2027-03-01" });
  await db.close();
});

test("[BP-GLOBAL-AC-006 BP-ACADEMIC-SUBJECT-001] refuses a close that changes the start date, a close with no end date, and any DELETE", async () => {
  const db = await migrated();
  await refusedWith(
    db,
    `UPDATE academic_subject_versions SET status = 'archived', effective_to = '2027-03-01', effective_from = '2026-12-01' WHERE id = '${S2}';`,
    /locale\.subject_version_immutable/,
  );
  await refusedWith(
    db,
    `UPDATE academic_subject_versions SET status = 'archived' WHERE id = '${S2}';`,
    /locale\.subject_version_immutable/,
  );
  await refusedWith(
    db,
    `DELETE FROM academic_subject_versions WHERE id = '${S2}';`,
    /locale\.subject_version_immutable/,
  );
  await db.close();
});

test("[BP-GLOBAL-AC-006 BP-ACADEMIC-SUBJECT-001] refuses an end date before the start date and a missing start date", async () => {
  const db = await migrated();
  await refusedWith(
    db,
    `UPDATE academic_subject_versions SET status = 'archived', effective_to = '2026-11-01' WHERE id = '${S2}';`,
    /academic_subject_versions_window_check/,
  );
  await refusedWith(
    db,
    `INSERT INTO academic_subject_versions
       (tenant_id, organization_id, code, code_normalized, name, name_normalized, curriculum_version,
        schema_variant_id, status, version_no, created_by)
     VALUES ('${T_NBO}', '${O_NBO}', 'PHY', 'phy', 'Physics', 'physics', '2026', '${VARIANT}',
        'active', 1, '${ACTOR}');`,
    /null value in column "effective_from"/,
  );
  await db.close();
});

test("[BP-GLOBAL-AC-006 BP-ACADEMIC-SUBJECT-001] RLS stays enabled on the subject version table after the migration", async () => {
  const db = await migrated();
  const row = (
    await db.query(
      "SELECT relrowsecurity FROM pg_class WHERE relname = 'academic_subject_versions'",
    )
  ).rows[0];
  assert.equal(row.relrowsecurity, true);
  await db.close();
});
