// ADR-007 Amendment 7 / INV-SEC-265: storage for the operation-bound cohort
// change and platform-administrator invitation step-ups
// (20261215140000_control_plane_pending_elevations_amendment7.sql). Each
// migration file is applied verbatim on PGlite over minimal parent tables.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..');
const BEFORE = [
  '20261209110200_42_session_elevations_release_control_binding.sql',
  '20261210120000_42_first_school_lifecycle_binding.sql',
  '20261213163000_control_plane_pending_elevations.sql',
];
const AMENDMENT7 = '20261215140000_control_plane_pending_elevations_amendment7.sql';
const USER = '00000000-0000-4000-8000-000000000002';
const FACTOR = '00000000-0000-4000-8000-000000000003';
const KEY = `sha256:${'a'.repeat(64)}`;
const DIGEST = `sha256:${'b'.repeat(64)}`;
const COHORT = 'control-plane:release-authority.change-cohort';
const INVITE = 'identity.platform_administrator.invitation_issue';
const PROVISION = 'control-plane:platform.tenant.provision';
const LOOKUP = 'control-plane:release-authority.lookup';

async function withDatabase(applyAmendment7, run) {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
      CREATE TABLE public.bff_sessions (id uuid PRIMARY KEY);
      CREATE TABLE public.bff_session_principals (user_id uuid PRIMARY KEY);
      INSERT INTO public.bff_session_principals VALUES ('${USER}');
      CREATE TABLE public.session_elevations (
        id serial PRIMARY KEY,
        purpose text NOT NULL,
        revoked_at timestamptz
      );`);
    for (const name of [...BEFORE, ...(applyAmendment7 ? [AMENDMENT7] : [])]) {
      await db.exec(await readFile(join(dir, name), 'utf8'));
    }
    await run(db);
  } finally {
    await db.close();
  }
}

async function pending(db, operation, purpose) {
  const { rows } = await db.query(
    'INSERT INTO public.bff_sessions VALUES (gen_random_uuid()) RETURNING id',
  );
  await db.query(
    `INSERT INTO public.control_plane_pending_elevations
       (session_id, user_id, operation, purpose, idempotency_key, evidence_digest, factor_ref, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, now() + interval '5 minutes')`,
    [rows[0].id, USER, operation, purpose, KEY, DIGEST, FACTOR],
  );
}

async function elevation(db, purpose, key, digest, consumed = false) {
  await db.query(
    `INSERT INTO public.session_elevations
       (purpose, bound_idempotency_key, bound_evidence_digest, consumed_at, revoked_at)
     VALUES ($1, $2, $3, $4, $4)`,
    [purpose, key, digest, consumed ? new Date() : null],
  );
}

async function refused(promise, constraint) {
  await assert.rejects(promise, (error) => {
    assert.equal(error.code, '23514');
    assert.match(error.message, new RegExp(constraint));
    return true;
  });
}

test('without Amendment 7 storage both bound step-ups are refused (the defect)', async () => {
  await withDatabase(false, async (db) => {
    await refused(pending(db, COHORT, 'PLATFORM_RELEASE_CONTROL'), 'operation_check');
    // The old purpose pairing refuses it as well; PostgreSQL may name either CHECK.
    await refused(
      pending(db, INVITE, 'PLATFORM_ROLE_GRANT'),
      'control_plane_pending_elevations_(operation_)?check',
    );
    await refused(
      elevation(db, 'PLATFORM_ROLE_GRANT', KEY, DIGEST),
      'session_elevations_release_control_bound',
    );
  });
});

test('the cohort change is stored only under PLATFORM_RELEASE_CONTROL', async () => {
  await withDatabase(true, async (db) => {
    await pending(db, COHORT, 'PLATFORM_RELEASE_CONTROL');
    for (const purpose of ['PLATFORM_ROLE_GRANT', 'PLATFORM_TENANT_LIFECYCLE']) {
      await refused(pending(db, COHORT, purpose), 'control_plane_pending_elevations_check');
    }
  });
});

test('the platform-administrator invitation is stored only under PLATFORM_ROLE_GRANT', async () => {
  await withDatabase(true, async (db) => {
    await pending(db, INVITE, 'PLATFORM_ROLE_GRANT');
    for (const purpose of ['PLATFORM_RELEASE_CONTROL', 'PLATFORM_TENANT_LIFECYCLE']) {
      await refused(pending(db, INVITE, purpose), 'control_plane_pending_elevations_check');
    }
  });
});

test('the six earlier operations keep exactly their purposes and unknown operations stay refused', async () => {
  await withDatabase(true, async (db) => {
    await pending(db, PROVISION, 'PLATFORM_TENANT_LIFECYCLE');
    await pending(db, LOOKUP, 'PLATFORM_RELEASE_CONTROL');
    await refused(pending(db, PROVISION, 'PLATFORM_RELEASE_CONTROL'), 'control_plane_pending_elevations_check');
    await refused(pending(db, LOOKUP, 'PLATFORM_ROLE_GRANT'), 'control_plane_pending_elevations_check');
    for (const operation of [
      'identity.platform_administrator.grant_issue',
      'control-plane:release-authority.change_cohort',
      'control-plane:identity.platform_administrator.invitation_issue',
    ]) {
      // PLATFORM_RELEASE_CONTROL satisfies the pairing, so only the operation list refuses.
      await refused(pending(db, operation, 'PLATFORM_RELEASE_CONTROL'), 'operation_check');
    }
  });
});

test('a PLATFORM_ROLE_GRANT elevation is either fully bound or unbound and unspent', async () => {
  await withDatabase(true, async (db) => {
    await elevation(db, 'PLATFORM_ROLE_GRANT', KEY, DIGEST);
    await elevation(db, 'PLATFORM_ROLE_GRANT', KEY, DIGEST, true);
    await elevation(db, 'PLATFORM_ROLE_GRANT', null, null);
    const bound = 'session_elevations_release_control_bound';
    await refused(elevation(db, 'PLATFORM_ROLE_GRANT', KEY, null), bound);
    await refused(elevation(db, 'PLATFORM_ROLE_GRANT', null, DIGEST), bound);
    await refused(elevation(db, 'PLATFORM_ROLE_GRANT', 'sha256:short', DIGEST), bound);
    await refused(elevation(db, 'PLATFORM_ROLE_GRANT', null, null, true), bound);
    // Unchanged neighbours: release control must bind; lifecycle may bind.
    await refused(elevation(db, 'PLATFORM_RELEASE_CONTROL', null, null), bound);
    await elevation(db, 'PLATFORM_TENANT_LIFECYCLE', KEY, DIGEST);
    await elevation(db, 'PLATFORM_TENANT_LIFECYCLE', null, null);
  });
});
