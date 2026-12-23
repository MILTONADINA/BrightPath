import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { journeyUuid } from './enrolment-journey-evidence';

/** Read only the dedicated synthetic grantee's stranded grant from stack B.
 * No authority is seeded, reset or removed here. Cleanup uses the real portal
 * revoke ceremony; an interrupted issue must not poison every later run.
 */
export function strandedOperatorGrantSql(grantee: string): string {
  assert.equal(journeyUuid(grantee), '5e1f000d-0000-4000-8000-00000000000b');
  return `BEGIN READ ONLY;
    SELECT g.id FROM public.access_grants g
    JOIN public.profiles p ON p.id = g.principal_id AND p.tenant_id IS NULL
    WHERE g.principal_id = '${grantee}'::uuid
      AND g.granted_by = '5e1f000d-0000-4000-8000-000000000001'::uuid
      AND g.tenant_id IS NULL AND g.organization_id IS NULL
      AND g.scope_kind = 'PLATFORM' AND g.role = 'platform_operator'
      AND g.status = 'ACTIVE' AND g.effective_from <= now()
      AND (g.effective_to IS NULL OR g.effective_to > now())
      AND NOT EXISTS (SELECT 1 FROM public.platform_grant_revocations r WHERE r.grant_id = g.id)
    ORDER BY g.id LIMIT 2;
    COMMIT;`;
}

export function strandedOperatorGrants(grantee: string, env: NodeJS.ProcessEnv = process.env): string[] {
  assert.equal(env.COMPOSE_PROJECT_NAME, 'bp-v1b-20261127', 'operator fixture requires local stack B');
  assert.equal(new URL(env.APP_URL ?? '').origin, 'https://bp-staging-b.localhost:19443');
  const output = execFileSync('docker', [
    'exec', '-i', 'bp-v1b-20261127-db-1', 'psql', '-X', '-U', 'postgres', '-d', 'postgres',
    '-v', 'ON_ERROR_STOP=1', '-Atq',
  ], { input: strandedOperatorGrantSql(grantee), encoding: 'utf8', timeout: 30_000 }).trim();
  const ids = output ? output.split('\n').map(journeyUuid) : [];
  assert.ok(ids.length <= 1, 'multiple synthetic platform grants require investigation');
  return ids;
}
