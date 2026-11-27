import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";

// ADR-012 F10 (INV-CONC-023): the revoke-only capability is stored as a digest
// in a service-only table. These are the SQL-level proofs — RLS, grants,
// hash-only storage and table shape — so backend jest never has to read
// supabase/ and the canonical backend-only mount stays self-contained.
const thisDirectory = dirname(fileURLToPath(import.meta.url));
const migrationFile = join(
  thisDirectory,
  "..",
  "20261120234000_native_revocation_capability.sql",
);

const tenantId = "10000000-0000-4000-8000-000000000001";
const userId = "20000000-0000-4000-8000-000000000001";
const sessionId = "30000000-0000-4000-8000-000000000001";
const providerSessionId = "provider-session-fixture";
const capabilityHash = "a".repeat(64);
const rawCapability = `global.${userId}.${providerSessionId}.${"b".repeat(43)}`;

async function migratedDatabase() {
  const database = new PGlite();
  await database.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role;
    CREATE TABLE public.tenants(id uuid PRIMARY KEY);
    CREATE TABLE public.user_sessions(
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL,
      tenant_id uuid,
      session_token text NOT NULL,
      expires_at timestamptz NOT NULL,
      is_active boolean DEFAULT true,
      ended_at timestamptz,
      updated_at timestamptz DEFAULT now(),
      UNIQUE(user_id, session_token)
    );
    INSERT INTO public.tenants VALUES ('${tenantId}');
    INSERT INTO public.user_sessions(id, user_id, tenant_id, session_token, expires_at)
      VALUES ('${sessionId}', '${userId}', '${tenantId}', '${providerSessionId}', now() + interval '1 hour');
  `);
  await database.exec(await readFile(migrationFile, "utf8"));
  return database;
}

const insertRow = (database, hash = capabilityHash) =>
  database.query(
    `INSERT INTO public.native_session_revocations
       (session_id, tenant_id, user_id, provider_session_id, capability_hash)
     VALUES ($1, $2, $3, $4, $5)`,
    [sessionId, tenantId, userId, providerSessionId, hash],
  );

test("F10: the revocation table holds only a capability digest, never a credential", async () => {
  const database = await migratedDatabase();
  try {
    const { rows } = await database.query(
      `SELECT column_name, is_nullable, data_type
         FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'native_session_revocations'
        ORDER BY ordinal_position`,
    );
    assert.deepEqual(
      rows.map((row) => [row.column_name, row.is_nullable, row.data_type]),
      [
        ["session_id", "NO", "uuid"],
        // Nullable for exactly the parent user_sessions case: a platform actor
        // has no tenant, and the value is server-derived, never request-supplied.
        ["tenant_id", "YES", "uuid"],
        ["user_id", "NO", "uuid"],
        ["provider_session_id", "NO", "text"],
        ["capability_hash", "NO", "text"],
        ["consumed_at", "YES", "timestamp with time zone"],
        ["provider_pending", "NO", "boolean"],
      ],
    );

    const { rows: defaults } = await database.query(
      `SELECT column_default FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'native_session_revocations'
          AND column_name = 'provider_pending'`,
    );
    assert.equal(defaults[0].column_default, "true");

    // The CHECK constraint is what makes "hash-only" enforceable rather than a
    // convention: neither the raw capability nor any other digest shape fits it.
    await assert.rejects(insertRow(database, rawCapability), /check constraint/);
    await assert.rejects(insertRow(database, "a".repeat(63)), /check constraint/);
    await assert.rejects(insertRow(database, "A".repeat(64)), /check constraint/);
    await insertRow(database);
  } finally {
    await database.close();
  }
});

test("F10: anon and authenticated have no grant and the deny-direct policy hides rows even if one is added", async () => {
  const database = await migratedDatabase();
  try {
    const { rows: privileges } = await database.query(
      `SELECT
         has_table_privilege('anon', 'public.native_session_revocations', 'SELECT') AS anon_select,
         has_table_privilege('anon', 'public.native_session_revocations', 'INSERT') AS anon_insert,
         has_table_privilege('authenticated', 'public.native_session_revocations', 'SELECT') AS auth_select,
         has_table_privilege('authenticated', 'public.native_session_revocations', 'INSERT') AS auth_insert,
         has_table_privilege('authenticated', 'public.native_session_revocations', 'UPDATE') AS auth_update,
         has_table_privilege('authenticated', 'public.native_session_revocations', 'DELETE') AS auth_delete,
         has_table_privilege('service_role', 'public.native_session_revocations', 'SELECT') AS service_select,
         has_table_privilege('service_role', 'public.native_session_revocations', 'INSERT') AS service_insert,
         has_table_privilege('service_role', 'public.native_session_revocations', 'UPDATE') AS service_update,
         has_table_privilege('service_role', 'public.native_session_revocations', 'DELETE') AS service_delete`,
    );
    assert.deepEqual(privileges[0], {
      anon_select: false,
      anon_insert: false,
      auth_select: false,
      auth_insert: false,
      auth_update: false,
      auth_delete: false,
      service_select: true,
      service_insert: true,
      service_update: true,
      service_delete: true,
    });

    const { rows: rls } = await database.query(
      `SELECT relrowsecurity FROM pg_class
        WHERE oid = 'public.native_session_revocations'::regclass`,
    );
    assert.equal(rls[0].relrowsecurity, true);

    const { rows: policies } = await database.query(
      `SELECT polname, pg_get_expr(polqual, polrelid) AS using_expr,
              pg_get_expr(polwithcheck, polrelid) AS check_expr
         FROM pg_policy
        WHERE polrelid = 'public.native_session_revocations'::regclass`,
    );
    assert.deepEqual(policies, [
      {
        polname: "native_session_revocations_deny_direct",
        using_expr: "false",
        check_expr: "false",
      },
    ]);

    // Direct client access is refused by the missing grant...
    await database.exec("SET ROLE authenticated");
    await assert.rejects(
      database.query("SELECT * FROM public.native_session_revocations"),
      /permission denied/,
    );
    await assert.rejects(insertRow(database), /permission denied/);
    await database.exec("RESET ROLE");

    // ...and the policy is a second, independent refusal: a future grant
    // regression would still expose no row to a client role.
    await database.exec(
      "GRANT SELECT ON public.native_session_revocations TO authenticated",
    );
    await insertRow(database);
    await database.exec("SET ROLE authenticated");
    const { rows: visible } = await database.query(
      "SELECT * FROM public.native_session_revocations",
    );
    assert.deepEqual(visible, []);
    await database.exec("RESET ROLE");
  } finally {
    await database.close();
  }
});

test("F10: the revocation row is session-scoped and cascades with its parent session", async () => {
  const database = await migratedDatabase();
  try {
    const { rows: constraints } = await database.query(
      `SELECT contype, confdeltype, confrelid::regclass::text AS referenced
         FROM pg_constraint
        WHERE conrelid = 'public.native_session_revocations'::regclass
          AND contype IN ('p', 'f')`,
    );
    assert.equal(
      constraints.filter((row) => row.contype === "p").length,
      1,
      "session_id is the primary key",
    );
    assert.deepEqual(
      constraints
        .filter((row) => row.contype === "f")
        .map((row) => [row.referenced, row.confdeltype])
        .sort(),
      [
        ["tenants", "a"],
        // ON DELETE CASCADE: a deleted parent session leaves no orphan digest.
        ["user_sessions", "c"],
      ],
    );

    const { rows: indexes } = await database.query(
      `SELECT indexname FROM pg_indexes
        WHERE schemaname = 'public' AND tablename = 'native_session_revocations'`,
    );
    const names = indexes.map((row) => row.indexname);
    assert.ok(names.includes("native_session_revocations_pkey"));
    assert.ok(names.includes("native_session_revocations_tenant_idx"));

    await insertRow(database);
    await database.query("DELETE FROM public.user_sessions WHERE id = $1", [
      sessionId,
    ]);
    const { rows } = await database.query(
      "SELECT count(*)::int AS n FROM public.native_session_revocations",
    );
    assert.equal(rows[0].n, 0);
  } finally {
    await database.close();
  }
});
