// INV-VERIFY-024-CLASS: Walks every test file under the backend source and evidence trees and asserts the map cites only real ones.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

/** AC6: the wave l criteria map names every item, and every test it cites is
 * a file that exists and contains the cited name. */
const ROOT = join(__dirname, '../../..');
const MAP = join(ROOT, 'docs/evidence/b86-wave-l-criteria-map.json');
const ITEMS = [
  'J083',
  'J091',
  'J135',
  'J138',
  'J192',
  'J193',
  'J194',
  'J195',
  'J197',
];

const testFiles = (directory: string): string[] =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return testFiles(path);
    return /\.(?:spec|test)\.(?:ts|mjs)$/.test(entry.name)
      ? [relative(ROOT, path)]
      : [];
  });
const TEST_FILES = new Set(
  ['backend/src', 'docs/evidence'].flatMap((tree) =>
    testFiles(join(ROOT, tree)),
  ),
);

interface Entry {
  item: string;
  clause: string;
  criterion: string;
  test: { file: string; name: string }[];
  code: string[];
  missing: string[];
}
const record = (value: unknown): value is object =>
  typeof value === 'object' && value !== null;
const texts = (value: unknown): value is string[] =>
  Array.isArray(value) &&
  value.every((line: unknown) => typeof line === 'string' && line !== '');
function isCitation(value: unknown): value is { file: string; name: string } {
  return (
    record(value) &&
    'file' in value &&
    'name' in value &&
    texts([value.file, value.name])
  );
}
function isEntry(value: unknown): value is Entry {
  return (
    record(value) &&
    'item' in value &&
    'clause' in value &&
    'criterion' in value &&
    'test' in value &&
    'code' in value &&
    'missing' in value &&
    texts([value.item, value.clause, value.criterion]) &&
    Array.isArray(value.test) &&
    value.test.every(isCitation) &&
    texts(value.code) &&
    texts(value.missing)
  );
}

function problems(map: unknown): string[] {
  if (!Array.isArray(map) || !map.every(isEntry)) return ['malformed map'];
  const found: string[] = [];
  for (const item of ITEMS)
    if (map.filter((entry) => entry.item === item).length !== 1)
      found.push(`${item}: not listed exactly once`);
  for (const entry of map) {
    if (entry.test.length === 0 && entry.missing.length === 0)
      found.push(`${entry.item}: no test and nothing declared missing`);
    for (const { file, name } of entry.test)
      if (!TEST_FILES.has(file))
        found.push(`${entry.item}: no test file ${file}`);
      else if (!readFileSync(join(ROOT, file), 'utf8').includes(name))
        found.push(`${entry.item}: no test named ${name}`);
    for (const reference of entry.code)
      if (!existsSync(join(ROOT, reference.split(':')[0])))
        found.push(`${entry.item}: no code file ${reference}`);
  }
  return found;
}

describe('wave l criteria map', () => {
  it('names every item, with tests and code that exist', () => {
    expect(existsSync(MAP)).toBe(true);
    const map: unknown = JSON.parse(readFileSync(MAP, 'utf8'));
    expect(problems(map)).toEqual([]);
  });

  it('refuses a cited file that is not a test file', () => {
    const file = 'docs/evidence/b86-wave-l-criteria-map.json';
    const found = problems([
      {
        item: 'J083',
        clause: 'INV-DATA-012',
        criterion: 'AC1',
        test: [{ file, name: 'J083' }],
        code: [],
        missing: [],
      },
    ]);
    expect(found).toContain(`J083: no test file ${file}`);
  });

  it('reports a missing item, an absent test file and an absent test name', () => {
    const planted = {
      item: 'J083',
      clause: 'INV-DATA-012',
      criterion: 'AC1',
      test: [
        { file: 'backend/src/wiring/no-such.spec.ts', name: 'anything' },
        {
          file: 'backend/src/wiring/wave-l.routes.spec.ts',
          name: ['no', 'such', 'test'].join(' '),
        },
      ],
      code: ['backend/src/no-such.ts:1'],
      missing: [],
    };
    const found = problems([planted]);
    expect(found).toContain('J197: not listed exactly once');
    expect(found).toContain(
      'J083: no test file backend/src/wiring/no-such.spec.ts',
    );
    expect(found).toContain('J083: no test named no such test');
    expect(found).toContain('J083: no code file backend/src/no-such.ts:1');
  });
});
