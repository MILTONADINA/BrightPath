import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { setTimeout } from 'node:timers/promises';

/** Read-only pacing of retained synthetic fixtures. Never changes policy or budget rows. */
export type BudgetKind = 'invitations' | 'operator-mfa';
export const BUDGET_PACING_TIMEOUT_MS = 3_720_000;

export function requireBudgetTarget(env: NodeJS.ProcessEnv): void {
  assert.equal(env.COMPOSE_PROJECT_NAME, 'bp-v1b-20261127', 'budget pacing requires local stack B');
  assert.equal(new URL(env.APP_URL ?? '').origin, 'https://bp-staging-b.localhost:19443');
}

export function budgetPacingSql(kind: BudgetKind, limit = 3, windowSeconds = 900): string {
  assert.ok(Number.isSafeInteger(limit) && limit >= 2);
  assert.ok(Number.isSafeInteger(windowSeconds) && windowSeconds > 0 && windowSeconds <= 3600);
  // Twice a complete run: three invitation issues; one deliberately wrong MFA
  // plus a successful reservation (success releases its own reservation).
  const source = kind === 'invitations'
    ? `SELECT i.created_at AS at FROM public.identity_invitations i
       JOIN public.profiles p ON p.id = i.issued_by AND p.tenant_id = i.tenant_id
       WHERE i.tenant_id = '5e1f0001-0000-4000-8000-000000000001'::uuid
         AND p.email = 'synthetic.stepup@example.org'
         AND i.created_at >= now() - interval '3600 seconds'`
    : `SELECT occurred_at AS at FROM public.bff_ceremony_failures
       WHERE user_id = '5e1f000d-0000-4000-8000-000000000001'::uuid
         AND purpose = 'ELEVATE_ROLE_GRANT'
         AND occurred_at > now() - interval '${windowSeconds} seconds'`;
  const capacity = kind === 'invitations' ? 20 : limit;
  const headroom = kind === 'invitations' ? 6 : 2;
  const window = kind === 'invitations' ? 3600 : windowSeconds;
  const pendingWait = kind === 'invitations'
    ? `(SELECT ceil(extract(epoch FROM (expires_at - now())) * 1000)::bigint + 1000
        FROM public.identity_invitations
        WHERE tenant_id = '5e1f0001-0000-4000-8000-000000000001'::uuid
          AND organization_id = '5e1f0002-0000-4000-8000-000000000001'::uuid
          AND state = 'pending' AND expires_at > now()
        ORDER BY expires_at DESC OFFSET 144 LIMIT 1)`
    : '0';
  return `BEGIN READ ONLY;
    WITH recent AS (${source}), ranked AS (
      SELECT at, row_number() OVER (ORDER BY at DESC) AS position FROM recent
    ) SELECT GREATEST(COALESCE(ceil(extract(epoch FROM (
      max(at) FILTER (WHERE position = ${capacity - headroom + 1})
        + interval '${window} seconds' - now())) * 1000)::bigint + 1000, 0),
        COALESCE(${pendingWait}, 0)) AS wait_ms
      FROM ranked;
    COMMIT;`;
}

export async function waitForBudgetHeadroom(
  kind: BudgetKind,
  readWait: () => number,
  sleep: (ms: number) => Promise<unknown> = setTimeout,
): Promise<void> {
  // Re-read after waiting: another local run may have consumed capacity.
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const waitMs = readWait();
    assert.ok(Number.isSafeInteger(waitMs) && waitMs >= 0 && waitMs <= 3_601_000,
      'invalid synthetic budget wait; refusing to change or bypass the control');
    console.log(`[budget-pacing] kind=${kind} wait_ms=${waitMs} attempt=${attempt + 1}`);
    if (waitMs === 0) return;
    await sleep(waitMs);
  }
  throw new Error(`synthetic ${kind} budget remained occupied after four full-window waits`);
}

export async function paceListABudget(kind: BudgetKind, env: NodeJS.ProcessEnv = process.env): Promise<void> {
  requireBudgetTarget(env);
  let limit = 3;
  let windowSeconds = 900;
  if (kind === 'operator-mfa') {
    // Read ONLY the two non-secret, allowlisted policy values, never container env as a whole.
    const values = execFileSync('docker', ['exec', 'bp-v1b-20261127-backend-1', 'printenv',
      'BFF_VERIFICATION_LIMIT', 'BFF_VERIFICATION_WINDOW_SECONDS'], { encoding: 'utf8', timeout: 30_000 }).trim().split('\n');
    assert.equal(values.length, 2);
    [limit, windowSeconds] = values.map(Number);
  }
  console.log(`[budget-policy] kind=${kind} limit=${kind === 'invitations' ? 20 : limit} window_seconds=${kind === 'invitations' ? 3600 : windowSeconds} headroom=${kind === 'invitations' ? 6 : 2} route=pacing`);
  const sql = budgetPacingSql(kind, limit, windowSeconds);
  await waitForBudgetHeadroom(kind, () => {
    const output = execFileSync('docker', ['exec', '-i', 'bp-v1b-20261127-db-1',
      'psql', '-X', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-Atq'],
    { input: sql, encoding: 'utf8', timeout: 30_000 }).trim();
    assert.match(output, /^\d+$/);
    return Number(output);
  });
}
