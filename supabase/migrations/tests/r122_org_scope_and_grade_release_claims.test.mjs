import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrationPath = join(
  here,
  '..',
  '20260822010000_r122_org_scope_and_grade_release_claims.sql',
);

const ids = {
  tenantA: '10000000-0000-4000-8000-000000000001',
  tenantB: '10000000-0000-4000-8000-000000000002',
  schoolA: '20000000-0000-4000-8000-000000000001',
  schoolB: '20000000-0000-4000-8000-000000000002',
  schoolC: '20000000-0000-4000-8000-000000000003',
  adminA: '30000000-0000-4000-8000-000000000001',
  target: '30000000-0000-4000-8000-000000000002',
  recipient: '30000000-0000-4000-8000-000000000003',
  platformAdmin: '30000000-0000-4000-8000-000000000004',
  assessment: '40000000-0000-4000-8000-000000000001',
};

async function setup({
  adminOrganization = ids.schoolA,
  memberships = [ids.schoolA, ids.schoolB],
  applyMigration = true,
} = {}) {
  const db = new PGlite();
  await db.exec(`
    CREATE ROLE anon NOLOGIN;
    CREATE ROLE authenticated NOLOGIN;
    CREATE ROLE service_role NOLOGIN BYPASSRLS;
    CREATE SCHEMA auth;
    GRANT USAGE ON SCHEMA auth TO authenticated;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
      SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated;

    CREATE TABLE public.tenants (id uuid PRIMARY KEY);
    CREATE TABLE public.organizations (
      id uuid PRIMARY KEY,
      tenant_id uuid NOT NULL REFERENCES public.tenants(id)
    );
    CREATE TABLE public.public_users (id uuid PRIMARY KEY);
    CREATE TABLE public.profiles (
      id uuid PRIMARY KEY,
      tenant_id uuid,
      organization_id uuid
    );
    CREATE TABLE public.user_roles (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL,
      tenant_id uuid,
      organization_id uuid,
      role text NOT NULL
    );
    CREATE TABLE public.org_users (
      user_id uuid NOT NULL,
      organization_id uuid NOT NULL,
      status text DEFAULT 'active',
      PRIMARY KEY (user_id, organization_id)
    );
    CREATE TABLE public.organization_billing_contacts (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      organization_id uuid NOT NULL,
      contact_name text NOT NULL,
      email text NOT NULL
    );
    CREATE TABLE public.policy_templates (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      organization_id uuid,
      policy_type text NOT NULL,
      policy_key text NOT NULL
    );
    CREATE TABLE public.assessments (
      id uuid PRIMARY KEY,
      tenant_id uuid NOT NULL REFERENCES public.tenants(id)
    );
    CREATE TABLE public.notifications (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid,
      recipient_id uuid NOT NULL,
      status text,
      metadata jsonb,
      sent_at timestamptz,
      created_at timestamptz DEFAULT now(),
      deleted_at timestamptz
    );

    ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.org_users ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.organization_billing_contacts ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.policy_templates ENABLE ROW LEVEL SECURITY;
    GRANT SELECT, INSERT, UPDATE, DELETE ON
      public.user_roles,
      public.org_users,
      public.organization_billing_contacts,
      public.policy_templates
    TO authenticated;

    INSERT INTO public.tenants VALUES ('${ids.tenantA}'), ('${ids.tenantB}');
    INSERT INTO public.organizations VALUES
      ('${ids.schoolA}', '${ids.tenantA}'),
      ('${ids.schoolB}', '${ids.tenantA}'),
      ('${ids.schoolC}', '${ids.tenantB}');
    INSERT INTO public.public_users VALUES
      ('${ids.adminA}'),
      ('${ids.target}'),
      ('${ids.recipient}'),
      ('${ids.platformAdmin}');
    INSERT INTO public.profiles VALUES
      ('${ids.adminA}', '${ids.tenantA}', '${ids.schoolA}');
    INSERT INTO public.user_roles (user_id, tenant_id, organization_id, role)
      VALUES ('${ids.platformAdmin}', NULL, NULL, 'platform_admin');
    INSERT INTO public.assessments VALUES
      ('${ids.assessment}', '${ids.tenantA}');
    INSERT INTO public.notifications
      (tenant_id, recipient_id, status, metadata, sent_at)
      VALUES (
        '${ids.tenantA}',
        '${ids.recipient}',
        'sent',
        '{"type":"grade_release","assessment_id":"${ids.assessment}"}',
        '2026-08-20T00:00:00Z'
      );
  `);
  await db.query(
    `INSERT INTO public.user_roles
      (user_id, tenant_id, organization_id, role)
     VALUES ($1, $2, $3, 'admin')`,
    [ids.adminA, ids.tenantA, adminOrganization],
  );
  for (const organizationId of memberships) {
    await db.query(
      `INSERT INTO public.org_users (user_id, organization_id, status)
       VALUES ($1, $2, 'active')`,
      [ids.adminA, organizationId],
    );
  }
  if (applyMigration) {
    await db.exec(await readFile(migrationPath, 'utf8'));
  }
  return db;
}

async function asCaller(db, userId) {
  await db.query(`SELECT set_config('request.jwt.claim.sub', $1, false)`, [
    userId,
  ]);
  await db.exec('SET ROLE authenticated');
}

async function asOwner(db) {
  await db.exec('RESET ROLE');
}

test('R122 same-row authority rejects admin-A plus member-B split grants', async () => {
  const db = await setup();
  try {
    const compatibility = await db.query(
      'SELECT public.is_org_admin() AS globally_authorized',
    );
    assert.deepEqual(compatibility.rows, [{ globally_authorized: false }]);
    await asCaller(db, ids.adminA);

    await assert.rejects(
      db.exec(`INSERT INTO public.user_roles
        (user_id, tenant_id, organization_id, role)
        VALUES ('${ids.target}', '${ids.tenantA}', '${ids.schoolB}', 'admin')`),
      (error) => error.code === '42501',
    );
    await assert.rejects(
      db.exec(`INSERT INTO public.org_users VALUES
        ('${ids.target}', '${ids.schoolB}', 'active')`),
      (error) => error.code === '42501',
    );
    await assert.rejects(
      db.exec(`INSERT INTO public.organization_billing_contacts
        (organization_id, contact_name, email)
        VALUES ('${ids.schoolB}', 'B', 'b@example.test')`),
      (error) => error.code === '42501',
    );
    await assert.rejects(
      db.exec(`INSERT INTO public.policy_templates
        (organization_id, policy_type, policy_key)
        VALUES ('${ids.schoolB}', 'privacy', 'b')`),
      (error) => error.code === '42501',
    );

    // The same capability row and target organization pair remains allowed.
    await db.exec(`
      INSERT INTO public.user_roles
        (user_id, tenant_id, organization_id, role)
        VALUES ('${ids.target}', '${ids.tenantA}', '${ids.schoolA}', 'teacher');
      INSERT INTO public.org_users VALUES
        ('${ids.target}', '${ids.schoolA}', 'active');
      INSERT INTO public.organization_billing_contacts
        (organization_id, contact_name, email)
        VALUES ('${ids.schoolA}', 'A', 'a@example.test');
      INSERT INTO public.policy_templates
        (organization_id, policy_type, policy_key)
        VALUES ('${ids.schoolA}', 'privacy', 'a');
    `);
  } finally {
    await asOwner(db);
    await db.close();
  }
});

test('R122 preserves platform administration without granting cross-org power to ordinary admins', async () => {
  const db = await setup();
  try {
    await asCaller(db, ids.platformAdmin);
    await db.exec(`
      INSERT INTO public.org_users VALUES
        ('${ids.target}', '${ids.schoolB}', 'active');
      INSERT INTO public.organization_billing_contacts
        (organization_id, contact_name, email)
        VALUES ('${ids.schoolC}', 'Platform', 'platform@example.test');
    `);
  } finally {
    await asOwner(db);
    await db.close();
  }
});

test('R122 safely backfills an unambiguous legacy admin role and membership', async () => {
  const db = await setup({
    adminOrganization: null,
    memberships: [],
  });
  try {
    const role = await db.query(
      `SELECT organization_id::text
       FROM public.user_roles
       WHERE user_id = $1 AND role = 'admin'`,
      [ids.adminA],
    );
    assert.deepEqual(role.rows, [{ organization_id: ids.schoolA }]);
    const membership = await db.query(
      `SELECT status
       FROM public.org_users
       WHERE user_id = $1 AND organization_id = $2`,
      [ids.adminA, ids.schoolA],
    );
    assert.deepEqual(membership.rows, [{ status: 'active' }]);

    await asCaller(db, ids.adminA);
    await db.exec(`INSERT INTO public.organization_billing_contacts
      (organization_id, contact_name, email)
      VALUES ('${ids.schoolA}', 'Legacy owner', 'legacy@example.test')`);
  } finally {
    await asOwner(db);
    await db.close();
  }
});

test('R122 aborts before mutation when a legacy admin role has multiple candidate organizations', async () => {
  const db = await setup({
    adminOrganization: null,
    memberships: [ids.schoolA, ids.schoolB],
    applyMigration: false,
  });
  try {
    await assert.rejects(
      db.exec(await readFile(migrationPath, 'utf8')),
      /legacy admin-role scope requires owner resolution.*multi_org=1/,
    );
    await db.exec('ROLLBACK');
    const role = await db.query(
      `SELECT organization_id::text
       FROM public.user_roles
       WHERE user_id = $1 AND role = 'admin'`,
      [ids.adminA],
    );
    assert.deepEqual(role.rows, [{ organization_id: null }]);
    const privateSchema = await db.query(
      `SELECT count(*)::int AS count
       FROM pg_namespace WHERE nspname = 'app_private'`,
    );
    assert.deepEqual(privateSchema.rows, [{ count: 0 }]);
  } finally {
    await db.close();
  }
});

test('R122 grade-release claim is durable before effect and unique across writers', async () => {
  const db = await setup();
  try {
    const backfill = await db.query(`
      SELECT tenant_id::text, assessment_id::text, recipient_id::text
      FROM public.grade_release_notification_claims
    `);
    assert.deepEqual(backfill.rows, [
      {
        tenant_id: ids.tenantA,
        assessment_id: ids.assessment,
        recipient_id: ids.recipient,
      },
    ]);

    await db.exec('DELETE FROM public.grade_release_notification_claims');
    const claimSql = `
      INSERT INTO public.grade_release_notification_claims
        (tenant_id, assessment_id, recipient_id)
      VALUES ('${ids.tenantA}', '${ids.assessment}', '${ids.recipient}')
      ON CONFLICT (tenant_id, assessment_id, recipient_id) DO NOTHING
      RETURNING recipient_id::text
    `;
    const winner = await db.query(claimSql);
    const loser = await db.query(claimSql);
    assert.deepEqual(winner.rows, [{ recipient_id: ids.recipient }]);
    assert.deepEqual(loser.rows, []);

    // A conclusively effect-free attempt can release its claim for retry.
    await db.exec(`DELETE FROM public.grade_release_notification_claims
      WHERE tenant_id = '${ids.tenantA}'
        AND assessment_id = '${ids.assessment}'
        AND recipient_id = '${ids.recipient}'`);
    const retry = await db.query(claimSql);
    assert.deepEqual(retry.rows, [{ recipient_id: ids.recipient }]);
  } finally {
    await db.close();
  }
});
