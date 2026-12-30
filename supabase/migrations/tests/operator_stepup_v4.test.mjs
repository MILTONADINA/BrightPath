import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { replayChain } from '../../../scripts/lib/pglite-whole-chain-replay.mjs';

const migrations = fileURLToPath(new URL('../', import.meta.url));
const digest = `sha256:${'0'.repeat(64)}`;
const user = '00000000-0000-4000-8000-000000000001';
const session = '00000000-0000-4000-8000-000000000002';
const factor = '00000000-0000-4000-8000-000000000003';

test('v4 ceremony storage admits exact cohort/invitation bindings and preserves old refusals and custody', async () => {
  const { db, failures } = await replayChain(migrations);
  try {
    assert.deepEqual(failures.filter(f => /session_elevations|pending_elevations|operator_stepup/.test(f.file)), []);
    await db.query('INSERT INTO auth.users(id) VALUES ($1)', [user]);
    await db.query('INSERT INTO public.bff_session_principals(user_id) VALUES ($1)', [user]);
    await db.query(`INSERT INTO public.bff_sessions
      (id,user_id,scope,principal_epoch,handle_hash,credential_envelope,idle_expires_at,absolute_expires_at)
      VALUES ($1,$2,'identity',0,$3,'test-envelope-1',now()+interval '1 hour',now()+interval '2 hours')`,
    [session, user, `test.${'0'.repeat(64)}`]);
    const pending = async (operation, purpose) => {
      await db.query(`INSERT INTO public.control_plane_pending_elevations
        (session_id,user_id,operation,purpose,idempotency_key,evidence_digest,factor_ref,expires_at)
        VALUES ($1,$2,$3,$4,$5,$5,$6,now()+interval '5 minutes')`,
      [session, user, operation, purpose, digest, factor]);
      await db.query('DELETE FROM public.control_plane_pending_elevations WHERE session_id=$1', [session]);
    };
    const elevation = (purpose, binding = digest) => db.query(`INSERT INTO public.session_elevations
      (tenant_id,user_id,session_id,session_generation,purpose,factor_id,factor_version,method,
       granted_at,expires_at,bound_idempotency_key,bound_evidence_digest)
      VALUES (NULL,$1,$2,0,$3,$4,0,'PASSWORD_TOTP',now(),now()+interval '5 minutes',$5,$5) RETURNING id`,
    [user, session, purpose, factor, binding]);
    await pending('control-plane:release-authority.change-cohort', 'PLATFORM_RELEASE_CONTROL');
    await pending('identity.platform_administrator.invitation_issue', 'PLATFORM_ROLE_GRANT');
    const stored = await elevation('PLATFORM_ROLE_GRANT');
    assert.equal(stored.rows.length, 1);
    for (const [operation, purpose] of [
      ['control-plane:release-authority.lookup', 'PLATFORM_ROLE_GRANT'],
      ['identity.platform_administrator.invitation_issue', 'PLATFORM_RELEASE_CONTROL'],
    ]) await assert.rejects(pending(operation, purpose), { code: '23514' });
    await assert.rejects(elevation('PLATFORM_RELEASE_CONTROL', null), { code: '23514' });
    await assert.rejects(elevation('PLATFORM_TENANT_LIFECYCLE', 'invalid'), { code: '23514' });
    await assert.rejects(pending('unknown', 'PLATFORM_RELEASE_CONTROL'), { code: '23514' });
    await assert.rejects(db.query('UPDATE public.session_elevations SET bound_evidence_digest=$1 WHERE id=$2',
      [`sha256:${'1'.repeat(64)}`, stored.rows[0].id]), { code: '23514' });
    const security = await db.query(`SELECT relname,relrowsecurity,
      has_table_privilege('anon',oid,'INSERT') AS anon_insert,
      has_table_privilege('authenticated',oid,'SELECT') AS authenticated_read
      FROM pg_class WHERE oid IN ('public.session_elevations'::regclass,'public.control_plane_pending_elevations'::regclass)`);
    assert.equal(security.rows.length, 2);
    assert.ok(security.rows.every(r => r.relrowsecurity && !r.anon_insert && !r.authenticated_read));
    console.log('SQL_CEREMONY desired_v4_writes=3 old_refusals=3 custody=preserved');
  } finally {
    await db.close();
  }
});
