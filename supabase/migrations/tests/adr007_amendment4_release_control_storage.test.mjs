// ADR-007 Amendment 4 (INV-AUTHZ-044, INV-AUTHZ-090, INV-AUTHZ-110): the two
// additive storage migrations. The tables carry only the columns the CHECKs
// read, with the constraints exactly as the previous migrations left them;
// each migration file under test is then applied verbatim.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";

const dir = join(dirname(fileURLToPath(import.meta.url)), "..");
const ELEVATIONS = "20261208160000_42_session_elevations_release_control_purpose.sql";
const GRANTS = "20261208160100_30_access_grants_release_owner_role.sql";
const TENANT = "11111111-1111-1111-1111-111111111111";
const ORG = "22222222-2222-2222-2222-222222222222";

async function withDatabase(run) {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE TABLE public.session_elevations (
        id serial PRIMARY KEY,
        tenant_id uuid,
        purpose text NOT NULL,
        CONSTRAINT session_elevations_purpose_check
          CHECK (purpose IN ('ROLE_GRANT', 'FACTOR_CHANGE', 'TENANT_LIFECYCLE', 'PLATFORM_ROLE_GRANT', 'PLATFORM_TENANT_LIFECYCLE')),
        CONSTRAINT session_elevations_scope_matches_purpose
          CHECK ((purpose IN ('PLATFORM_ROLE_GRANT', 'PLATFORM_TENANT_LIFECYCLE')) = (tenant_id IS NULL))
      );
      CREATE TABLE public.access_grants (
        id serial PRIMARY KEY,
        tenant_id uuid,
        organization_id uuid,
        scope_kind text NOT NULL,
        role text,
        delegable boolean NOT NULL DEFAULT false,
        mfa_condition varchar(16) NOT NULL DEFAULT 'NONE',
        parent_grant_id integer,
        CONSTRAINT access_grants_scope_shape CHECK (
          (scope_kind = 'SCHOOL' AND tenant_id IS NOT NULL AND organization_id IS NOT NULL)
          OR (scope_kind = 'TENANT' AND tenant_id IS NOT NULL AND organization_id IS NULL)
          OR (scope_kind = 'PLATFORM' AND tenant_id IS NULL AND organization_id IS NULL
              AND role = 'platform_operator')),
        CONSTRAINT access_grants_role_closed CHECK (
          role IS NULL OR role IN ('platform_operator', 'school_administrator', 'teacher',
                                   'finance_preparer', 'finance_approver')),
        CONSTRAINT access_grants_role_scope CHECK (
          role IS NULL
          OR (role = 'platform_operator' AND scope_kind = 'PLATFORM')
          OR (role <> 'platform_operator' AND scope_kind = 'SCHOOL'))
      );
    `);
    await db.exec(await readFile(join(dir, ELEVATIONS), "utf8"));
    await db.exec(await readFile(join(dir, GRANTS), "utf8"));
    await run(db);
  } finally {
    await db.close();
  }
}

const refuses = (db, sql) => assert.rejects(db.exec(sql), /check constraint/);

test("PLATFORM_RELEASE_CONTROL is a platform purpose: tenant NULL only", async () => {
  await withDatabase(async (db) => {
    await db.exec(`INSERT INTO public.session_elevations (tenant_id, purpose)
                   VALUES (NULL, 'PLATFORM_RELEASE_CONTROL')`);
    await refuses(db, `INSERT INTO public.session_elevations (tenant_id, purpose)
                       VALUES ('${TENANT}', 'PLATFORM_RELEASE_CONTROL')`);
    await refuses(db, `INSERT INTO public.session_elevations (tenant_id, purpose)
                       VALUES (NULL, 'RELEASE_CONTROL')`);
  });
});

test("existing elevation purposes keep their scopes", async () => {
  await withDatabase(async (db) => {
    await db.exec(`INSERT INTO public.session_elevations (tenant_id, purpose) VALUES
                   (NULL, 'PLATFORM_ROLE_GRANT'), (NULL, 'PLATFORM_TENANT_LIFECYCLE'),
                   ('${TENANT}', 'ROLE_GRANT'), ('${TENANT}', 'TENANT_LIFECYCLE')`);
    await refuses(db, `INSERT INTO public.session_elevations (tenant_id, purpose)
                       VALUES (NULL, 'ROLE_GRANT')`);
    await refuses(db, `INSERT INTO public.session_elevations (tenant_id, purpose)
                       VALUES ('${TENANT}', 'PLATFORM_ROLE_GRANT')`);
  });
});

test("platform_release_owner is PLATFORM-only, non-delegable, MFA-required and never derived", async () => {
  await withDatabase(async (db) => {
    await db.exec(`INSERT INTO public.access_grants (scope_kind, role, delegable, mfa_condition)
                   VALUES ('PLATFORM', 'platform_release_owner', false, 'REQUIRED')`);
    await refuses(db, `INSERT INTO public.access_grants (scope_kind, role, delegable, mfa_condition)
                       VALUES ('PLATFORM', 'platform_release_owner', true, 'REQUIRED')`);
    await refuses(db, `INSERT INTO public.access_grants (scope_kind, role, delegable, mfa_condition)
                       VALUES ('PLATFORM', 'platform_release_owner', false, 'NONE')`);
    await refuses(db, `INSERT INTO public.access_grants
                       (scope_kind, role, delegable, mfa_condition, parent_grant_id)
                       VALUES ('PLATFORM', 'platform_release_owner', false, 'REQUIRED', 1)`);
    await refuses(db, `INSERT INTO public.access_grants
                       (tenant_id, organization_id, scope_kind, role, mfa_condition)
                       VALUES ('${TENANT}', '${ORG}', 'SCHOOL', 'platform_release_owner', 'REQUIRED')`);
    await refuses(db, `INSERT INTO public.access_grants (tenant_id, scope_kind, role, mfa_condition)
                       VALUES ('${TENANT}', 'PLATFORM', 'platform_release_owner', 'REQUIRED')`);
  });
});

test("the exact row releaseOwnerGrantData writes is accepted (modelled columns)", async () => {
  // Mirrors backend/src/auth/role-grants/release-owner-grant.helper.ts
  // releaseOwnerGrantData for the columns these migrations constrain.
  await withDatabase(async (db) => {
    await db.exec(`INSERT INTO public.access_grants
      (tenant_id, organization_id, scope_kind, role, delegable, mfa_condition, parent_grant_id)
      VALUES (NULL, NULL, 'PLATFORM', 'platform_release_owner', false, 'REQUIRED', NULL)`);
    const { rows } = await db.query(
      `SELECT count(*)::int AS n FROM public.access_grants WHERE role = 'platform_release_owner'`);
    assert.equal(rows[0].n, 1);
  });
});

test("existing roles keep their scopes and unknown roles stay refused", async () => {
  await withDatabase(async (db) => {
    await db.exec(`INSERT INTO public.access_grants (scope_kind, role) VALUES ('PLATFORM', 'platform_operator');
                   INSERT INTO public.access_grants (tenant_id, organization_id, scope_kind, role)
                   VALUES ('${TENANT}', '${ORG}', 'SCHOOL', 'teacher')`);
    await refuses(db, `INSERT INTO public.access_grants (scope_kind, role) VALUES ('PLATFORM', 'teacher')`);
    await refuses(db, `INSERT INTO public.access_grants (scope_kind, role) VALUES ('PLATFORM', 'release_owner')`);
    // A NULL role is judged exactly as the previous definition judged it
    // (SQL NULL in IN/=): this migration is a union and changes nothing else.
  });
});
