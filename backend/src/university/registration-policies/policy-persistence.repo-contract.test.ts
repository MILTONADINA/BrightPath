import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

describe('registration policy real persistence (host-only contract)', () => {
  it('replays the whole migration chain and exercises the real Prisma publication and atomic audit writers for all six families', () => {
    const root = resolve(__dirname, '../../../..');
    const output = execFileSync(
      process.execPath,
      [
        resolve(__dirname, 'policy-persistence.runner.mjs'),
        resolve(root, 'scripts/lib/pglite-whole-chain-replay.mjs'),
        resolve(root, 'supabase/migrations'),
      ],
      {
        cwd: resolve(root, 'backend'),
        encoding: 'utf8',
        timeout: 240000,
        maxBuffer: 4 * 1024 * 1024,
      },
    );
    expect(output).toContain(
      'PASS persistence: 12 immutable lifecycle facts and 12 atomic audit facts; authenticated access refused',
    );
    expect(output).toContain(
      'PASS approver handoff: 12 real issuer nominations with finite windows and reasoned append-only events',
    );
    for (const family of [
      'workload',
      'section',
      'browse',
      'waitlist',
      'registration',
      'late_transition',
    ]) {
      expect(output).toContain(
        `PASS ${family}: real draft -> independent publication -> exact projection -> response-loss replay; immutable history`,
      );
    }
    process.stdout.write(output);
  }, 250000);
});
