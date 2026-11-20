import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

/** PostgreSQL-compatible in-process engine in a child: Jest cannot import the
 * PGlite WASM runtime. Reuse the repository's existing locked query runner.
 */
export class GrantListPostgresFixture {
  private steps: Array<{ sql: string; values?: unknown[] }> = [];
  exec(sql: string): void {
    this.steps.push({ sql });
  }
  prepare(sql: string) {
    let index = 0;
    const text = sql.replace(/\?/g, () => `$${++index}`);
    return {
      run: (...values: unknown[]) => this.steps.push({ sql: text, values }),
    };
  }
  query(sql: string, values: unknown[]): Record<string, unknown>[] {
    const out = execFileSync(
      process.execPath,
      [join(__dirname, '../../queues/scale-pglite-runner.mjs')],
      {
        input: JSON.stringify([...this.steps, { sql, values }]),
        cwd: join(__dirname, '../../..'),
        maxBuffer: 8 * 1024 * 1024,
      },
    );
    const results = JSON.parse(out.toString());
    for (const result of results)
      if (result.error) throw new Error(result.error);
    return results.at(-1).rows;
  }
}

export function fixtureId(name: string): string {
  const hex = createHash('sha256').update(name).digest('hex').slice(0, 32);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
