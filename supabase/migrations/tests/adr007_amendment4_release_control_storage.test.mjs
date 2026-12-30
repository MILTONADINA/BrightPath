// ADR-007 Amendment 4 (INV-AUTHZ-044, INV-AUTHZ-090, INV-AUTHZ-110): the
// additive storage migrations, including rulings R1 (operation-bound,
// single-use release-control step-up) and R2 (revocable release ownership)
// of CTO-RELEASE-CONTROL-RUNTIME-002. The tables carry only the columns the
// CHECKs and triggers read, with the constraints exactly as the previous
// migrations left them; each migration file under test is applied verbatim.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..');
const ELEVATIONS = '20261209110000_42_session_elevations_release_control_purpose.sql';
const GRANTS = '20261209110100_30_access_grants_release_owner_role.sql';
const BINDING = '20261209110200_42_session_elevations_release_control_binding.sql';
const FIRST_SCHOOL_BINDING = '20261210120000_42_first_school_lifecycle_binding.sql';
const REVOCATIONS = '20261118120000_30_platform_grant_revocations.sql';
const OWNER_REVOCATION = '20261209110300_30_release_owner_grant_revocation.sql';
const TENANT = '11111111-1111-1111-1111-111111111111';
const ORG = '22222222-2222-2222-2222-222222222222';
const KEY = `sha256:${'a'.repeat(64)}`;
const DIGEST = `sha256:${'b'.repeat(64)}`;

async function withDatabase(run) {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE ROLE anon; CREATE ROLE authenticated;
      CREATE TABLE public.session_elevations (
        id serial PRIMARY KEY,
        tenant_id uuid,
        purpose text NOT NULL,
        revoked_at timestamptz,
        CONSTRAINT session_elevations_purpose_check
          CHECK (purpose IN ('ROLE_GRANT', 'FACTOR_CHANGE', 'TENANT_LIFECYCLE', 'PLATFORM_ROLE_GRANT', 'PLATFORM_TENANT_LIFECYCLE')),
        CONSTRAINT session_elevations_scope_matches_purpose
          CHECK ((purpose IN ('PLATFORM_ROLE_GRANT', 'PLATFORM_TENANT_LIFECYCLE')) = (tenant_id IS NULL))
      );
      CREATE TABLE public.access_grants (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id uuid,
        organization_id uuid,
        scope_kind text NOT NULL,
        role text,
        principal_id uuid NOT NULL DEFAULT gen_random_uuid(),
        status varchar(16) NOT NULL DEFAULT 'ACTIVE',
        effective_from timestamptz NOT NULL DEFAULT now() - interval '1 hour',
        effective_to timestamptz,
        delegable boolean NOT NULL DEFAULT false,
        mfa_condition varchar(16) NOT NULL DEFAULT 'NONE',
        parent_grant_id uuid,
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
    await db.exec(await readFile(join(dir, ELEVATIONS), 'utf8'));
    await db.exec(await readFile(join(dir, GRANTS), 'utf8'));
    await db.exec(await readFile(join(dir, BINDING), 'utf8'));
    await db.exec(await readFile(join(dir, REVOCATIONS), 'utf8'));
    await db.exec(await readFile(join(dir, OWNER_REVOCATION), 'utf8'));
    await run(db);
  } finally {
    await db.close();
  }
}

const refuses = (db, sql) => assert.rejects(db.exec(sql), /check constraint/);

test('PLATFORM_RELEASE_CONTROL is a platform purpose: tenant NULL only', async () => {
  await withDatabase(async (db) => {
    await db.exec(`INSERT INTO public.session_elevations
                   (tenant_id, purpose, bound_idempotency_key, bound_evidence_digest)
                   VALUES (NULL, 'PLATFORM_RELEASE_CONTROL', '${KEY}', '${DIGEST}')`);
    await refuses(
      db,
      `INSERT INTO public.session_elevations
                       (tenant_id, purpose, bound_idempotency_key, bound_evidence_digest)
                       VALUES ('${TENANT}', 'PLATFORM_RELEASE_CONTROL', '${KEY}', '${DIGEST}')`
    );
    await refuses(
      db,
      `INSERT INTO public.session_elevations (tenant_id, purpose)
                       VALUES (NULL, 'RELEASE_CONTROL')`
    );
  });
});

test('existing elevation purposes keep their scopes', async () => {
  await withDatabase(async (db) => {
    await db.exec(`INSERT INTO public.session_elevations (tenant_id, purpose) VALUES
                   (NULL, 'PLATFORM_ROLE_GRANT'), (NULL, 'PLATFORM_TENANT_LIFECYCLE'),
                   ('${TENANT}', 'ROLE_GRANT'), ('${TENANT}', 'TENANT_LIFECYCLE')`);
    await refuses(
      db,
      `INSERT INTO public.session_elevations (tenant_id, purpose)
                       VALUES (NULL, 'ROLE_GRANT')`
    );
    await refuses(
      db,
      `INSERT INTO public.session_elevations (tenant_id, purpose)
                       VALUES ('${TENANT}', 'PLATFORM_ROLE_GRANT')`
    );
  });
});

test('platform_release_owner is PLATFORM-only, non-delegable, MFA-required and never derived', async () => {
  await withDatabase(async (db) => {
    await db.exec(`INSERT INTO public.access_grants (scope_kind, role, delegable, mfa_condition)
                   VALUES ('PLATFORM', 'platform_release_owner', false, 'REQUIRED')`);
    await refuses(
      db,
      `INSERT INTO public.access_grants (scope_kind, role, delegable, mfa_condition)
                       VALUES ('PLATFORM', 'platform_release_owner', true, 'REQUIRED')`
    );
    await refuses(
      db,
      `INSERT INTO public.access_grants (scope_kind, role, delegable, mfa_condition)
                       VALUES ('PLATFORM', 'platform_release_owner', false, 'NONE')`
    );
    await refuses(
      db,
      `INSERT INTO public.access_grants
                       (scope_kind, role, delegable, mfa_condition, parent_grant_id)
                       VALUES ('PLATFORM', 'platform_release_owner', false, 'REQUIRED', gen_random_uuid())`
    );
    await refuses(
      db,
      `INSERT INTO public.access_grants
                       (tenant_id, organization_id, scope_kind, role, mfa_condition)
                       VALUES ('${TENANT}', '${ORG}', 'SCHOOL', 'platform_release_owner', 'REQUIRED')`
    );
    await refuses(
      db,
      `INSERT INTO public.access_grants (tenant_id, scope_kind, role, mfa_condition)
                       VALUES ('${TENANT}', 'PLATFORM', 'platform_release_owner', 'REQUIRED')`
    );
  });
});

test('the exact row releaseOwnerGrantData writes is accepted (modelled columns)', async () => {
  // Mirrors backend/src/auth/role-grants/release-owner-grant.helper.ts
  // releaseOwnerGrantData for the columns these migrations constrain.
  await withDatabase(async (db) => {
    await db.exec(`INSERT INTO public.access_grants
      (tenant_id, organization_id, scope_kind, role, delegable, mfa_condition, parent_grant_id)
      VALUES (NULL, NULL, 'PLATFORM', 'platform_release_owner', false, 'REQUIRED', NULL)`);
    const { rows } = await db.query(
      `SELECT count(*)::int AS n FROM public.access_grants WHERE role = 'platform_release_owner'`
    );
    assert.equal(rows[0].n, 1);
  });
});

test('existing roles keep their scopes and unknown roles stay refused', async () => {
  await withDatabase(async (db) => {
    await db.exec(`INSERT INTO public.access_grants (scope_kind, role) VALUES ('PLATFORM', 'platform_operator');
                   INSERT INTO public.access_grants (tenant_id, organization_id, scope_kind, role)
                   VALUES ('${TENANT}', '${ORG}', 'SCHOOL', 'teacher')`);
    await refuses(
      db,
      `INSERT INTO public.access_grants (scope_kind, role) VALUES ('PLATFORM', 'teacher')`
    );
    await refuses(
      db,
      `INSERT INTO public.access_grants (scope_kind, role) VALUES ('PLATFORM', 'release_owner')`
    );
    // A NULL role is judged exactly as the previous definition judged it
    // (SQL NULL in IN/=): this migration is a union and changes nothing else.
  });
});

const raises = (db, sql, pattern) => assert.rejects(db.exec(sql), pattern);

test('P2 lifecycle binding is immutable, spent once, rollback-safe and cannot widen another purpose', async () => {
  await withDatabase(async (db) => {
    await db.exec(await readFile(join(dir, FIRST_SCHOOL_BINDING), 'utf8'));
    await db.exec(`INSERT INTO public.session_elevations
      (id, purpose, bound_idempotency_key, bound_evidence_digest)
      VALUES (10, 'PLATFORM_TENANT_LIFECYCLE', '${KEY}', '${DIGEST}')`);
    await raises(
      db,
      `UPDATE public.session_elevations SET bound_evidence_digest = '${KEY}' WHERE id = 10`,
      /immutable/
    );
    await refuses(
      db,
      `INSERT INTO public.session_elevations (purpose, bound_idempotency_key)
      VALUES ('PLATFORM_TENANT_LIFECYCLE', '${KEY}')`
    );
    await refuses(
      db,
      `INSERT INTO public.session_elevations (purpose, bound_idempotency_key, bound_evidence_digest)
      VALUES ('PLATFORM_ROLE_GRANT', '${KEY}', '${DIGEST}')`
    );
    await refuses(
      db,
      `INSERT INTO public.session_elevations (purpose) VALUES ('PLATFORM_RELEASE_CONTROL')`
    );
    await db.exec('BEGIN');
    await db.exec(
      `UPDATE public.session_elevations SET consumed_at = now(), revoked_at = now() WHERE id = 10`
    );
    await db.exec('ROLLBACK');
    const unspent = await db.query(
      'SELECT consumed_at FROM public.session_elevations WHERE id = 10'
    );
    assert.equal(unspent.rows[0].consumed_at, null);
    const spend = `UPDATE public.session_elevations SET consumed_at = now(), revoked_at = now()
      WHERE id = 10 AND consumed_at IS NULL AND revoked_at IS NULL RETURNING id`;
    assert.equal((await db.query(spend)).rows.length, 1);
    assert.equal((await db.query(spend)).rows.length, 0);
    await raises(
      db,
      `UPDATE public.session_elevations SET consumed_at = NULL WHERE id = 10`,
      /stays consumed/
    );
  });
});

test('R1: a release-control step-up carries exactly one well-formed binding; no other purpose carries one', async () => {
  await withDatabase(async (db) => {
    await refuses(
      db,
      `INSERT INTO public.session_elevations (tenant_id, purpose)
                       VALUES (NULL, 'PLATFORM_RELEASE_CONTROL')`
    );
    await refuses(
      db,
      `INSERT INTO public.session_elevations
                       (tenant_id, purpose, bound_idempotency_key, bound_evidence_digest)
                       VALUES (NULL, 'PLATFORM_RELEASE_CONTROL', 'sha256:short', '${DIGEST}')`
    );
    await refuses(
      db,
      `INSERT INTO public.session_elevations
                       (tenant_id, purpose, bound_idempotency_key, bound_evidence_digest)
                       VALUES (NULL, 'PLATFORM_ROLE_GRANT', '${KEY}', '${DIGEST}')`
    );
    await refuses(
      db,
      `INSERT INTO public.session_elevations (tenant_id, purpose, consumed_at, revoked_at)
                       VALUES (NULL, 'PLATFORM_ROLE_GRANT', now(), now())`
    );
    await refuses(
      db,
      `INSERT INTO public.session_elevations
                       (tenant_id, purpose, bound_idempotency_key, bound_evidence_digest, consumed_at)
                       VALUES (NULL, 'PLATFORM_RELEASE_CONTROL', '${KEY}', '${DIGEST}', now())`
    );
  });
});

test('R1: the binding is immutable, a spend is final and a revoked step-up is never spent', async () => {
  await withDatabase(async (db) => {
    await db.exec(`INSERT INTO public.session_elevations
                   (id, tenant_id, purpose, bound_idempotency_key, bound_evidence_digest)
                   VALUES (1, NULL, 'PLATFORM_RELEASE_CONTROL', '${KEY}', '${DIGEST}'),
                          (2, NULL, 'PLATFORM_RELEASE_CONTROL', '${KEY}', '${DIGEST}')`);
    await raises(
      db,
      `UPDATE public.session_elevations SET bound_idempotency_key = '${DIGEST}' WHERE id = 1`,
      /immutable/
    );
    await raises(
      db,
      `UPDATE public.session_elevations SET bound_evidence_digest = '${KEY}' WHERE id = 1`,
      /immutable/
    );
    await db.exec(
      `UPDATE public.session_elevations SET consumed_at = now(), revoked_at = now() WHERE id = 1`
    );
    await raises(
      db,
      `UPDATE public.session_elevations SET consumed_at = NULL WHERE id = 1`,
      /stays consumed/
    );
    await raises(
      db,
      `UPDATE public.session_elevations SET consumed_at = now() + interval '1 second' WHERE id = 1`,
      /stays consumed/
    );
    await db.exec(`UPDATE public.session_elevations SET revoked_at = now() WHERE id = 2`);
    await raises(
      db,
      `UPDATE public.session_elevations SET consumed_at = now() WHERE id = 2`,
      /cannot be consumed/
    );
  });
});

async function owner(db, principal, over = '') {
  const { rows } = await db.query(
    `INSERT INTO public.access_grants (scope_kind, role, principal_id, delegable, mfa_condition${over ? ', ' + over.split('=')[0] : ''})
     VALUES ('PLATFORM', 'platform_release_owner', '${principal}', false, 'REQUIRED'${over ? ', ' + over.split('=')[1] : ''})
     RETURNING id`
  );
  return rows[0].id;
}
const revoke = (grant, by) => `INSERT INTO public.platform_grant_revocations
  (grant_id, revoked_by, revoked_at, intent_id, request_digest)
  VALUES ('${grant}', '${by}', now(), gen_random_uuid(), '${'r'.repeat(64)}')`;
const A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const C = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

test('R2: another current release owner may revoke a release-owner grant, once and for good', async () => {
  await withDatabase(async (db) => {
    const ga = await owner(db, A);
    const gb = await owner(db, B);
    await db.exec(revoke(gb, A));
    await raises(db, `UPDATE public.platform_grant_revocations SET reason = 'undo'`, /append-only/);
    await raises(db, `DELETE FROM public.platform_grant_revocations`, /append-only/);
    // The revoked owner B can no longer revoke A, so A (the last owner) stays.
    await raises(db, revoke(ga, B), /last release owner is never revoked/);
  });
});

test('R2: self-revocation, a non-owner revoker and the last release owner are refused', async () => {
  await withDatabase(async (db) => {
    const ga = await owner(db, A);
    await raises(db, revoke(ga, A), /cannot revoke their own/);
    await raises(db, revoke(ga, C), /last release owner is never revoked/);
    // A scheduled, expired or EXITED ownership is no revoker either.
    const gc = await owner(db, C);
    await db.exec(`UPDATE public.access_grants SET status = 'EXITED' WHERE id = '${gc}'`);
    await raises(db, revoke(ga, C), /last release owner is never revoked/);
    const { rows } = await db.query(
      `SELECT count(*)::int AS n FROM public.platform_grant_revocations`
    );
    assert.equal(rows[0].n, 0);
  });
});

test('R2: platform_operator revocation is unchanged and a school grant is never named', async () => {
  await withDatabase(async (db) => {
    const { rows } = await db.query(
      `INSERT INTO public.access_grants (scope_kind, role, principal_id) VALUES ('PLATFORM', 'platform_operator', '${A}') RETURNING id`
    );
    await db.exec(revoke(rows[0].id, A));
    const school = await db.query(
      `INSERT INTO public.access_grants (tenant_id, organization_id, scope_kind, role)
       VALUES ('${TENANT}', '${ORG}', 'SCHOOL', 'teacher') RETURNING id`
    );
    await raises(db, revoke(school.rows[0].id, A), /only name a PLATFORM grant/);
  });
});
