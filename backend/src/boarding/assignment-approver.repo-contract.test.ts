import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

describe('assignment decisions through the school-named approver on the complete migration chain', () => {
  it('issues real nominations and admits only the named person of that school', () => {
    const root = resolve(__dirname, '../../..');
    const result = spawnSync(
      process.execPath,
      [
        resolve(__dirname, 'assignment-approver.runner.mjs'),
        resolve(root, 'scripts/lib/pglite-whole-chain-replay.mjs'),
        resolve(root, 'supabase/migrations'),
      ],
      {
        cwd: resolve(root, 'backend'),
        encoding: 'utf8',
        timeout: 180000,
      },
    );
    console.log(result.stdout);
    if (result.status !== 0)
      throw new Error(
        result.stderr ||
          result.error?.message ||
          `assignment proof exit ${result.status}`,
      );
    expect(result.stdout).toContain('ASSIGNMENT APPROVER RESULT: PASS');
  }, 200000);
});
