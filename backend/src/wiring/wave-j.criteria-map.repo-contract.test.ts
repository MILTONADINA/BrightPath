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

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isStrings = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((part) => typeof part === 'string');
const isTest = (value: unknown): value is Entry['test'][number] =>
  isRecord(value) &&
  typeof value.file === 'string' &&
  typeof value.name === 'string';
const isEntry = (value: unknown): value is Entry =>
  isRecord(value) &&
  typeof value.item === 'string' &&
  typeof value.clause === 'string' &&
  typeof value.criterion === 'string' &&
  Array.isArray(value.test) &&
  value.test.every(isTest) &&
  isStrings(value.code) &&
  isStrings(value.missing);

function parseEntries(text: string): Entry[] {
  const parsed: unknown = JSON.parse(text);
  if (!Array.isArray(parsed) || !parsed.every(isEntry))
    throw new Error('criteria map has the wrong shape');
  return parsed;
}
const entries = (): Entry[] => parseEntries(readFileSync(MAP, 'utf8'));

it.each([
  ['not a list', '{}'],
  ['an entry that is not an object', '[null]'],
  ['a missing field', '[{"item":"J118"}]'],
  [
    'a test without a name',
    '[{"item":"J118","clause":"FR-022","criterion":"c","test":[{"file":"f"}],"code":[],"missing":[]}]',
  ],
])('refuses a map that is %s', (_name, text) => {
  expect(() => parseEntries(text)).toThrow('criteria map');
});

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
