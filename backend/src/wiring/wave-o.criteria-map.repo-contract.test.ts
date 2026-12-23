/**
 * Wiring wave o (AC6): the criteria-to-test map names both items of the wave and
 * only tests and code that exist. Repository contract: it reads outside backend/.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../../..');
const MAP = 'docs/evidence/b86-wave-o-criteria-map.json';
const ITEMS = ['J004', 'P1#58'];

interface Entry {
  item: string;
  clause: string;
  criterion: string;
  test: { file: string; name: string }[];
  code: string[];
  missing?: string[];
}

function entries(): Entry[] {
  if (!existsSync(join(ROOT, MAP))) return [];
  const map: { entries: Entry[] } = JSON.parse(
    readFileSync(join(ROOT, MAP), 'utf8'),
  );
  return map.entries;
}

describe('AC6 wave o criteria-to-test map', () => {
  it('has one entry for every item of the wave', () => {
    expect(
      entries()
        .map((e) => e.item)
        .sort(),
    ).toEqual(ITEMS);
  });

  it('gives every entry a clause, a criterion, a test and code', () => {
    expect(entries().length).toBeGreaterThan(0);
    for (const entry of entries()) {
      expect(entry.clause).toMatch(/\S/);
      expect(entry.criterion).toMatch(/\S/);
      expect(entry.test.length).toBeGreaterThan(0);
      expect(entry.code.length).toBeGreaterThan(0);
    }
  });

  it('names only test files that exist and hold the named test', () => {
    const tests = entries().flatMap((e) => e.test);

    expect(tests.length).toBeGreaterThan(0);
    for (const { file, name } of tests) {
      expect([file, existsSync(join(ROOT, file))]).toEqual([file, true]);
      expect([file, readFileSync(join(ROOT, file), 'utf8')]).toEqual([
        file,
        expect.stringContaining(name),
      ]);
    }
  });

  it('names only code files that exist', () => {
    const code = entries().flatMap((e) => e.code);

    expect(code.length).toBeGreaterThan(0);
    for (const file of code)
      expect([file, existsSync(join(ROOT, file))]).toEqual([file, true]);
  });
});
