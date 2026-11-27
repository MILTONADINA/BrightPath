import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";

const migrationPath = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "20260825143000_revoke_retired_test_platform_admin_grant.sql",
);

async function withDatabase(run) {
  const database = new PGlite();
  try {
    await database.exec(`
      CREATE TABLE public.user_roles (
        id uuid PRIMARY KEY,
        user_id uuid NOT NULL,
        tenant_id uuid,
        organization_id uuid,
        role text NOT NULL
      );
    `);
    await run(database);
  } finally {
    await database.close();
  }
}

test("revokes only the exact retired unscoped platform-admin grant", async () => {
  await withDatabase(async (database) => {
    await database.exec(`
      INSERT INTO public.user_roles VALUES
        ('00000000-0000-0000-0000-000000000001', '498f71d5-4b67-4791-84f3-8b353eb882ac', NULL, NULL, 'platform_admin'),
        ('00000000-0000-0000-0000-000000000002', '498f71d5-4b67-4791-84f3-8b353eb882ac', NULL, NULL, 'teacher'),
        ('00000000-0000-0000-0000-000000000003', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', NULL, NULL, 'platform_admin'),
        ('00000000-0000-0000-0000-000000000004', '498f71d5-4b67-4791-84f3-8b353eb882ac', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', NULL, 'platform_admin');
    `);

    const migration = await readFile(migrationPath, "utf8");
    await database.exec(migration);

    const remaining = await database.query(
      "SELECT id::text FROM public.user_roles ORDER BY id",
    );
    assert.deepEqual(
      remaining.rows.map(({ id }) => id),
      [
        "00000000-0000-0000-0000-000000000002",
        "00000000-0000-0000-0000-000000000003",
        "00000000-0000-0000-0000-000000000004",
      ],
    );
  });
});

test("the exact revocation is idempotent", async () => {
  await withDatabase(async (database) => {
    const migration = await readFile(migrationPath, "utf8");
    await database.exec(migration);
    await database.exec(migration);
    const remaining = await database.query("SELECT count(*) AS count FROM public.user_roles");
    assert.equal(Number(remaining.rows[0].count), 0);
  });
});
