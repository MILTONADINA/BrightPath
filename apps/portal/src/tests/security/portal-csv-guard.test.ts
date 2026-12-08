import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { expect, it } from 'vitest';
import { buildCsv, parseCsvRows } from '@/lib/csv/serializeCsv';

it('SEC-013 static guard and hostile canaries reject raw CSV joins across portal source', () => {
  const result = spawnSync(
    process.execPath,
    ['--test', 'scripts/check-portal-csv-encoding.test.mjs'],
    {
      cwd: path.resolve(process.cwd(), '../..'),
      encoding: 'utf8',
      // Canaries include multiple complete portal scans; keep a finite budget
      // without cutting off a valid scan before its assertions can run.
      timeout: 600000,
    }
  );
  expect(result.error).toBeUndefined();
  expect(result.status, `${result.stdout}\n${result.stderr}`).toBe(0);
  expect(result.stdout).toContain('fail 0');
}, 610000);

it('SEC-013 the shared producer the guard requires neutralises spreadsheet formula cells', () => {
  const hostile = ['=HYPERLINK("https://attacker.invalid")', '+1+1', '-2+3', '@SUM(A1)'];
  const cells = parseCsvRows(buildCsv([hostile, ['plain', 'text', 'cells', 'only']])).flat();
  expect(cells).toHaveLength(8);
  for (const cell of cells) expect(cell).not.toMatch(/^[=+\-@]/);
  expect(cells).toEqual(expect.arrayContaining(['plain', 'text']));
});
