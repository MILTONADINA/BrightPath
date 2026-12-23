import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// Wave j criteria map: every item is named, and every test it cites exists.

const ROOT = join(__dirname, '../../..');
const MAP = join(ROOT, 'docs/evidence/b86-wave-j-criteria-map.json');

interface Entry {
  item: string;
  clause: string;
  criterion: string;
  test: { file: string; name: string }[];
  code: string[];
  missing: string[];
}

const entries = (): Entry[] => JSON.parse(readFileSync(MAP, 'utf8')) as Entry[];

it('names every item of the wave once', () => {
  expect(entries().map((entry) => entry.item)).toEqual([
    'J118',
    'J119',
    'J120',
  ]);
});

it('cites only test files that exist, holding the named test', () => {
  const broken = entries().flatMap((entry) =>
    entry.test
      .filter(
        ({ file, name }) =>
          !existsSync(join(ROOT, file)) ||
          !readFileSync(join(ROOT, file), 'utf8').includes(name),
      )
      .map(({ file, name }) => `${entry.item}: ${file} :: ${name}`),
  );
  expect(broken).toEqual([]);
});

it('gives each item a clause, a criterion, code that exists and a test or a stated gap', () => {
  for (const entry of entries()) {
    expect(entry.clause).toMatch(/FR-02[234]/);
    expect(entry.criterion.length).toBeGreaterThan(0);
    expect(entry.code.length).toBeGreaterThan(0);
    for (const path of entry.code)
      expect(existsSync(join(ROOT, path))).toBe(true);
    expect(entry.test.length + entry.missing.length).toBeGreaterThan(0);
  }
});
