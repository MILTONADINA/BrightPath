import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";

// feature-40 (BPA-UX-ACCESSIBILITY): proves the database invariants of the two
// migrations 2026-11-10 that this suite owns, in-process on pglite (no shared stack).
const thisDirectory = dirname(fileURLToPath(import.meta.url));
const migrationsDirectory = join(thisDirectory, "..");

async function migrationSql(suffix) {
  const names = (await readdir(migrationsDirectory))
    .filter((name) => /^20261110\d{6}_.*\.sql$/.test(name) && name.endsWith(suffix))
    .sort();
  assert.equal(names.length, 1, `expected one 2026-11-10 migration ending ${suffix}`);
  return readFile(join(migrationsDirectory, names[0]), "utf8");
}

async function expectRejection(promise, pattern) {
  await assert.rejects(promise, (error) => {
    assert.match(String(error.message), pattern);
    return true;
  });
}

test("BPA-UX-PLAIN-CONTENT-AC-001 (FR-016): students.last_name is nullable and never blank", async () => {
  const database = new PGlite();
  try {
    await database.exec(`
      CREATE TABLE public.students (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        first_name varchar(100) NOT NULL,
        last_name varchar(100) NOT NULL
      );
    `);
    await database.exec(await migrationSql("_students_last_name_nullable.sql"));

    await database.query(
      "INSERT INTO public.students (first_name, last_name) VALUES ($1, NULL)",
      ["Madonna"],
    );
    const stored = await database.query(
      "SELECT last_name FROM public.students WHERE first_name = 'Madonna'",
    );
    assert.equal(stored.rows[0].last_name, null);

    await expectRejection(
      database.query("INSERT INTO public.students (first_name, last_name) VALUES ('A', '')"),
      /students_last_name_not_blank/,
    );
    await expectRejection(
      database.query("INSERT INTO public.students (first_name, last_name) VALUES ('A', '   ')"),
      /students_last_name_not_blank/,
    );
    await database.query(
      "INSERT INTO public.students (first_name, last_name) VALUES ('Amina', 'Bello')",
    );
  } finally {
    await database.close();
  }
});

test("BPA-UX-ACCESSIBILITY (US-40.4): ux_evidence_records is tenant-scoped, RLS on, closed-set and append-only", async () => {
  const database = new PGlite();
  try {
    // Supabase provides these client roles; pglite does not, so the test creates them.
    await database.exec(`
      CREATE ROLE anon NOLOGIN;
      CREATE ROLE authenticated NOLOGIN;
      CREATE TABLE public.tenants (id uuid PRIMARY KEY DEFAULT gen_random_uuid());
    `);
    await database.exec(await migrationSql("_ux_evidence_records.sql"));

    const rls = await database.query(
      "SELECT relrowsecurity FROM pg_class WHERE oid = 'public.ux_evidence_records'::regclass",
    );
    assert.equal(rls.rows[0].relrowsecurity, true);

    const tenant = await database.query("INSERT INTO public.tenants DEFAULT VALUES RETURNING id");
    const tenantId = tenant.rows[0].id;
    const digest = "a".repeat(64);
    await database.query(
      `INSERT INTO public.ux_evidence_records
         (tenant_id, journey_id, kind, artifact_digest, device, locale, result)
       VALUES ($1, 'attendance-register', 'USABILITY_SESSION', $2, 'named-android', 'en', 'PASS')`,
      [tenantId, digest],
    );

    await expectRejection(
      database.query(
        `INSERT INTO public.ux_evidence_records
           (tenant_id, journey_id, kind, artifact_digest, device, locale, result)
         VALUES ($1, 'j', 'SCREENSHOT', $2, 'd', 'en', 'PASS')`,
        [tenantId, digest],
      ),
      /ux_evidence_records_kind_check/,
    );
    await expectRejection(
      database.query(
        `INSERT INTO public.ux_evidence_records
           (tenant_id, journey_id, kind, artifact_digest, device, locale, result)
         VALUES ($1, 'j', 'WIREFLOW_REVIEW', 'not-a-sha256', 'd', 'en', 'PASS')`,
        [tenantId],
      ),
      /ux_evidence_records_artifact_digest_check/,
    );

    await expectRejection(
      database.query("UPDATE public.ux_evidence_records SET result = 'FAIL'"),
      /append-only/,
    );
    await expectRejection(database.query("DELETE FROM public.ux_evidence_records"), /append-only/);
  } finally {
    await database.close();
  }
});
