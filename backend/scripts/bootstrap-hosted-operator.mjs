#!/usr/bin/env node
// INV-AUTHZ-090: protected deployment ceremony, never an HTTP route or release exemption.
// No .env loader, provider signup, signing, tenant grant or contact-based identity lookup.
import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { bindBootstrapFactor, verifiedBootstrapFactor } from './bootstrap-hosted-factor.mjs';

const require = createRequire(import.meta.url);
const NIL = '00000000-0000-0000-0000-000000000000';
const ENV_NAME = /^[A-Z_][A-Z0-9_]*$/;
const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EXPECTED_SECRET = 'BRIGHTPATH_HOSTED_BOOTSTRAP_SECRET';
const REFUSAL = 'HOSTED_BOOTSTRAP_REFUSED';
const hash = (text) => createHash('sha256').update(text).digest('hex');
const refuse = () => {
  throw new Error(REFUSAL);
};

function inputs(argv, env) {
  const allowed = new Set([
    '--provider-subject',
    '--provider-factor-id',
    '--database-url-env',
    '--secret-env',
    '--reason',
  ]);
  const args = {};
  for (let i = 0; i < argv.length; i += 2) {
    const [flag, value] = [argv[i], argv[i + 1]];
    if (!allowed.has(flag) || flag in args || !value || value.startsWith('--'))
      refuse();
    args[flag] = value;
  }
  if (
    Object.keys(args).length !== allowed.size ||
    env.NODE_ENV !== 'production'
  )
    refuse();
  const subject = args['--provider-subject'];
  const factorId = args['--provider-factor-id'];
  const secretName = args['--secret-env'];
  const dbName = args['--database-url-env'];
  if (
    !UUID.test(subject) ||
    !UUID.test(factorId) ||
    !ENV_NAME.test(secretName) ||
    !ENV_NAME.test(dbName) ||
    secretName === EXPECTED_SECRET
  )
    refuse();
  const expected = env[EXPECTED_SECRET];
  const supplied = env[secretName];
  if (
    !expected ||
    expected.length < 32 ||
    !supplied ||
    !timingSafeEqual(Buffer.from(hash(expected)), Buffer.from(hash(supplied)))
  )
    refuse();
  const url = new URL(env[dbName]);
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !url.hostname ||
    url.hostname !== env.BRIGHTPATH_BOOTSTRAP_DATABASE_HOST
  )
    refuse();
  const reason = args['--reason'].trim();
  if (!reason || reason.length > 500) refuse();
  return { subject, factorId, databaseUrl: url.href, reason };
}

async function bootstrap(db, input, operations, releaseOwnerOperations) {
  if (
    !Array.isArray(operations) ||
    operations.length === 0 ||
    operations.some((op) => typeof op !== 'string') ||
    !Array.isArray(releaseOwnerOperations) ||
    releaseOwnerOperations.length !== 5 ||
    releaseOwnerOperations.some((op) => typeof op !== 'string')
  )
    refuse();
  await db.query('BEGIN ISOLATION LEVEL READ COMMITTED');
  try {
    // Same lock as every API PLATFORM grant writer. READ COMMITTED takes a new
    // snapshot after waiting, so a concurrent winner is visible to this read.
    await db.query(
      "SELECT pg_advisory_xact_lock(hashtextextended('access-role-grants:platform', 0))",
    );
    const prior = await db.query(`SELECT EXISTS (
      SELECT 1 FROM public.access_grants WHERE scope_kind = 'PLATFORM' OR role = 'platform_operator'
      UNION ALL SELECT 1 FROM public.control_plane_audit_facts WHERE action = 'access.platform_grant.bootstrapped'
      UNION ALL SELECT 1 FROM public.mfa_factor_bindings WHERE provenance = 'BOOTSTRAP'
    ) AS present`);
    if (prior.rows[0]?.present !== false) refuse();
    // Deployer-created identity, selected by provider PK, never by contact. No
    // provider credential/token/password column is read. Provider signup stays OFF.
    const identity = await db.query(
      `SELECT id, email FROM auth.users WHERE id = $1::uuid
      AND role = 'authenticated' AND email IS NOT NULL AND email_confirmed_at IS NOT NULL
      AND deleted_at IS NULL AND is_anonymous = false
      AND (banned_until IS NULL OR banned_until <= now()) FOR UPDATE`,
      [input.subject],
    );
    if (identity.rows.length !== 1) refuse();
    const providerFactorId = await verifiedBootstrapFactor(db, input);
    const profile = await db.query(
      'SELECT tenant_id, school_id, organization_id, status, archived_at FROM public.profiles WHERE id = $1::uuid FOR UPDATE',
      [input.subject],
    );
    if (
      profile.rows.some(
        (p) =>
          p.tenant_id !== null ||
          p.school_id !== null ||
          p.organization_id !== null ||
          p.status !== 'active' ||
          p.archived_at !== null,
      )
    )
      refuse();
    const roles = await db.query(
      `SELECT EXISTS (
      SELECT 1 FROM public.user_roles WHERE user_id = $1::uuid
      UNION ALL SELECT 1 FROM public.access_grants WHERE principal_id = $1::uuid
    ) AS present`,
      [input.subject],
    );
    if (roles.rows[0]?.present !== false) refuse();
    if (profile.rows.length === 0) {
      await db.query(
        `INSERT INTO public.profiles
        (id, tenant_id, school_id, organization_id, status, email, email_verified, onboarding_complete, must_change_password)
        VALUES ($1::uuid, NULL, NULL, NULL, 'active', $2, true, false, false)`,
        [input.subject, identity.rows[0].email],
      );
    }
    // INV-AUTHZ-172: the tenant-less, live public.users mirror every request
    // snapshot reads; without it the operator reads as inactive and revoked and
    // the section-11 step-up is refused. An existing mirror is reused only when
    // already tenant-less and live; nothing is fabricated, merged or rehomed.
    const mirror = await db.query(
      'SELECT tenant_id, status, deleted_at FROM public.users WHERE id = $1::uuid FOR UPDATE',
      [input.subject],
    );
    if (
      mirror.rows.some(
        (u) =>
          u.tenant_id !== null || u.status !== 'active' || u.deleted_at !== null,
      )
    )
      refuse();
    if (mirror.rows.length === 0) {
      const email = String(identity.rows[0].email).trim().toLowerCase();
      const held = await db.query(
        'SELECT 1 FROM public.users WHERE email = $1',
        [email],
      );
      if (held.rows.length !== 0) refuse();
      await db.query(
        `INSERT INTO public.users (id, email, first_name, last_name, status, tenant_id, deleted_at)
        VALUES ($1::uuid, $2, '', '', 'active', NULL, NULL)`,
        [input.subject, email],
      );
    }
    const grantId = randomUUID(),
      intentId = randomUUID();
    await db.query(
      `INSERT INTO public.access_grants
      (id, tenant_id, scope_kind, organization_id, principal_id, role, operations, purposes,
       forbidden_purposes, delegable, mfa_condition, effective_from, effective_to, status,
       version, parent_grant_id, granted_by, intent_id, request_digest, grant_key)
      VALUES ($1::uuid, NULL, 'PLATFORM', NULL, $2::uuid, 'platform_operator', $3::text[], '{}',
       '{}', false, 'REQUIRED', now(), NULL, 'ACTIVE', 1, NULL, $4::uuid, $5::uuid, $6, $7)`,
      [
        grantId,
        input.subject,
        operations,
        NIL,
        intentId,
        hash(
          JSON.stringify([
            'hosted-platform-bootstrap',
            input.subject,
            input.reason,
          ]),
        ),
        hash(JSON.stringify(['platform', input.subject, intentId])),
      ],
    );
    await db.query(
      `INSERT INTO public.control_plane_audit_facts
      (action, resource_type, resource_id, outcome_code, actor_id, details)
      VALUES ('access.platform_grant.bootstrapped', 'access_grant', $1::uuid, 'BOOTSTRAPPED', NULL, $2::jsonb)`,
      [
        grantId,
        JSON.stringify({
          channel: 'hosted_bootstrap_cli',
          reason_digest: `sha256:${hash(input.reason)}`,
        }),
      ],
    );
    // ADR-007 Amendment 4: both grants and audit facts share this transaction
    // and platform lock. PostgreSQL now() gives both grants the same start.
    const ownerGrantId = randomUUID(),
      ownerIntentId = randomUUID();
    await db.query(
      `INSERT INTO public.access_grants
      (id, tenant_id, scope_kind, organization_id, principal_id, role, operations, purposes,
       forbidden_purposes, delegable, mfa_condition, effective_from, effective_to, status,
       version, parent_grant_id, granted_by, intent_id, request_digest, grant_key)
      VALUES ($1::uuid, NULL, 'PLATFORM', NULL, $2::uuid, 'platform_release_owner', $3::text[], '{}',
       '{}', false, 'REQUIRED', now(), NULL, 'ACTIVE', 1, NULL, $4::uuid, $5::uuid, $6, $7)`,
      [
        ownerGrantId,
        input.subject,
        releaseOwnerOperations,
        NIL,
        ownerIntentId,
        hash(
          JSON.stringify([
            'hosted-release-owner-bootstrap',
            input.subject,
            input.reason,
          ]),
        ),
        hash(
          JSON.stringify([
            'platform_release_owner',
            input.subject,
            ownerIntentId,
          ]),
        ),
      ],
    );
    await db.query(
      `INSERT INTO public.control_plane_audit_facts
      (action, resource_type, resource_id, outcome_code, actor_id, details)
      VALUES ('access.release_owner_grant.bootstrapped', 'access_grant', $1::uuid, 'BOOTSTRAPPED', NULL, $2::jsonb)`,
      [
        ownerGrantId,
        JSON.stringify({
          channel: 'hosted_bootstrap_cli',
          reason_digest: `sha256:${hash(input.reason)}`,
        }),
      ],
    );
    const bindingId = await bindBootstrapFactor(
      db, input.subject, providerFactorId, `sha256:${hash(input.reason)}`,
    );
    // Read the exact targets inside the transaction; output contains no identity or secret.
    const check = await db.query(
      "SELECT id FROM public.access_grants WHERE id=$1::uuid AND scope_kind='PLATFORM' AND role='platform_operator'",
      [grantId],
    );
    if (check.rows.length !== 1) refuse();
    const ownerCheck = await db.query(
      "SELECT id FROM public.access_grants WHERE id=$1::uuid AND principal_id=$2::uuid AND scope_kind='PLATFORM' AND role='platform_release_owner' AND delegable=false AND mfa_condition='REQUIRED'",
      [ownerGrantId, input.subject],
    );
    if (ownerCheck.rows.length !== 1) refuse();
    await db.query('COMMIT');
    return { grantId, bindingId };
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  }
}

export async function runHostedBootstrap(argv, deps) {
  let db;
  try {
    const input = inputs(argv, deps.env);
    const operations = deps.platformOperations();
    db = await deps.connect(input.databaseUrl);
    const { grantId, bindingId } = await bootstrap(
      db,
      input,
      operations,
      deps.releaseOwnerOperations(),
    );
    deps.out(`HOSTED_BOOTSTRAP_GRANTED grant_id=${grantId}`);
    deps.out(`HOSTED_BOOTSTRAP_FACTOR_BOUND binding_id=${bindingId}`);
    return 0;
  } catch {
    deps.err(REFUSAL);
    return 1;
  } finally {
    await db?.close().catch(() => {});
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  const code = await runHostedBootstrap(process.argv.slice(2), {
    env: process.env,
    platformOperations: () =>
      require('../dist/auth/role-grants/first-school-role.catalogue')
        .ROLE_CAPABILITIES.platform_operator,
    releaseOwnerOperations: () =>
      require('../dist/auth/role-grants/release-owner-grant.helper')
        .RELEASE_OWNER_OPERATIONS,
    connect: async (connectionString) => {
      const { Client } = require('pg');
      const client = new Client({
        connectionString,
        connectionTimeoutMillis: 10000,
        statement_timeout: 30000,
      });
      await client.connect();
      return {
        query: (sql, values) => client.query(sql, values),
        close: () => client.end(),
      };
    },
    out: (line) => console.log(line),
    err: (line) => console.error(line),
  });
  process.exitCode = code;
}
