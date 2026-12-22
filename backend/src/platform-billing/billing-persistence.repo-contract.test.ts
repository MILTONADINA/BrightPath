import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

describe('practice period persistence on the complete migration chain', () => {
  it('replays every migration and exercises real writes, constraints, RLS and the lifecycle handoff', () => {
    const root = join(__dirname, '../../..');
    const result = spawnSync(
      process.execPath,
      [join(__dirname, 'billing-persistence-runner.mjs')],
      {
        cwd: join(root, 'backend'),
        encoding: 'utf8',
        timeout: 180000,
        env: {
          ...process.env,
          TS_NODE_PROJECT: join(root, 'backend/tsconfig.json'),
        },
        input: JSON.stringify({
          migrations: join(root, 'supabase/migrations'),
          replayScript: join(root, 'scripts/lib/pglite-whole-chain-replay.mjs'),
          mutation: process.env.BP_BILLING_MUTATION,
        }),
      },
    );
    console.log(result.stdout);
    if (result.status !== 0)
      throw new Error(
        result.stderr ||
          result.error?.message ||
          `persistence exit ${result.status}`,
      );
    expect(result.stdout).toContain('PERSISTENCE RESULT: PASS');
  }, 200000);
});
