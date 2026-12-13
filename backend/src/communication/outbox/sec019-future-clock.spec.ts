import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

describe('SEC-019 independent future-clock regression', () => {
  it('runs the historical fixtures and the fixed-expiry sweep in isolated realms', () => {
    const result = spawnSync(
      process.execPath,
      [
        '--test',
        '--test-concurrency=1',
        'test/sec019-future-clock.test.cjs',
        'test/sec019-fixed-date-sweep.test.cjs',
      ],
      {
        cwd: resolve(__dirname, '../../..'),
        encoding: 'utf8',
        timeout: 780_000,
        maxBuffer: 32 * 1024 * 1024,
      },
    );
    if (result.status !== 0) {
      process.stdout.write(result.stdout);
      process.stderr.write(result.stderr);
    }
    expect(result.error).toBeUndefined();
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('SEC-019 fixed-expiry sweep:');
    expect(result.stdout).toContain('SEC-019 ambient clock: 2040-06-15');
  }, 800_000);
});
