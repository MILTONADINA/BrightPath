import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

// INV-TENANCY-001 / INV-TRUTH-004: execute the shipped helper's unchanged
// parameterised SQL inside a real transaction over the committed migration chain.
describe('exit-fence live-grant count against the migration schema', () => {
  it('counts exactly the two unrevoked, unexpired ACTIVE grants across schools of this tenant and principal', () => {
    const result = JSON.parse(
      execFileSync(
        process.execPath,
        [join(__dirname, 'principal-exit-fence.count.pglite-runner.cjs')],
        { cwd: join(__dirname, '../..'), encoding: 'utf8' },
      ),
    ) as { migrations: number; failures: unknown[]; remaining: number };
    expect(result.migrations).toBeGreaterThan(100);
    expect(result.failures).toEqual([]);
    expect(result.remaining).toBe(2);
  }, 120_000);
});
