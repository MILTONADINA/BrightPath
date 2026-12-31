import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

describe('J132/J133 committed-chain writer-to-reader persistence', () => {
  it('runs shipped lifecycle writers, closure, safety correction, audit rollback and direct-role refusals on PGlite', () => {
    const backend = resolve(__dirname, '../..');
    const repo = resolve(backend, '..');
    const output = execFileSync(
      process.execPath,
      [
        resolve(__dirname, 'security-governed-lifecycle.pglite-runner.cjs'),
        repo,
      ],
      {
        cwd: backend,
        encoding: 'utf8',
        timeout: 180000,
        env: {
          PATH: process.env.PATH,
          NODE_PATH: process.env.NODE_PATH,
          TMPDIR: process.env.TMPDIR,
          TS_NODE_PROJECT: resolve(backend, 'tsconfig.json'),
        },
        maxBuffer: 1024 * 1024,
      },
    );
    expect(output).toContain(
      'Security lifecycle denied: facility.workorder.safety.record',
    );
    expect(`${output.trim().split('\n').at(-1)}\n`).toMatch(
      /^PGLITE_LIFECYCLE_PASS migrations=\d+ replay_failures=0 types=3 safety_decisions=2 audit_receipts=5 rls=denied rollback=atomic\n$/,
    );
    console.log(output.trim());
  }, 190000);
});
