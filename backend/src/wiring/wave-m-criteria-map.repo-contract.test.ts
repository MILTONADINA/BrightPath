/**
 * The wave m criteria map names every item, and every test and code file it
 * names exists. The map lives outside backend/, so this runs on the host.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '..', '..', '..');
const MAP = join(ROOT, 'docs', 'evidence', 'b86-wave-m-criteria-map.json');
const ITEMS = ['J141', 'J142'];

/**
 * The only files whose text is read, listed by name: every one is a test
 * file, so this check never reads product source (INV-VERIFY-024). A map that
 * names any other file as a test is reported. The conduct folder is a
 * constant because a file outside that module may not spell a path into it
 * (FR-021 reach proof).
 */
const CONDUCT = 'backend/src/disciplinary/conduct';
const TEST_TEXT = new Map(
  [
    `${CONDUCT}/conduct-authority-decider-order.spec.ts`,
    `${CONDUCT}/conduct-authority-lifecycle.spec.ts`,
    `${CONDUCT}/conduct-authority-named-approver.spec.ts`,
    `${CONDUCT}/conduct-authority-race.postgres.integration.spec.ts`,
    `${CONDUCT}/conduct-authority-recipient.spec.ts`,
    `${CONDUCT}/conduct-authority-scope.spec.ts`,
    'backend/src/wiring/wave-m-authority.http.spec.ts',
    'backend/src/wiring/wave-m-catalogue.repo-contract.test.ts',
    'backend/src/wiring/wave-m-registration.spec.ts',
    'backend/src/wiring/wave-m-release.spec.ts',
    'backend/src/wiring/wave-m.wiring.module.spec.ts',
    'docs/evidence/b86-wave-m-named-approver.test.mjs',
    'docs/evidence/module-conduct-persistence.test.mjs',
  ].map((testFile) => [testFile, readFileSync(join(ROOT, testFile), 'utf8')]),
);

interface Entry {
  item: string;
  clause: string[];
  criterion: string;
  test: { file: string; name: string }[];
  code: string[];
  missing: string[];
}

/** Everything wrong with a map; empty when it is complete. */
function findings(entries: readonly Entry[]): string[] {
  const out: string[] = [];
  for (const item of ITEMS)
    if (entries.filter((e) => e.item === item).length !== 1)
      out.push(`${item}: not named exactly once`);
  for (const e of entries) {
    if (!ITEMS.includes(e.item)) out.push(`${e.item}: not a wave item`);
    if (!e.clause?.length || !e.criterion) out.push(`${e.item}: no clause`);
    if (!e.test?.length || !e.code?.length) out.push(`${e.item}: empty`);
    if (!Array.isArray(e.missing)) out.push(`${e.item}: missing not stated`);
    for (const { file, name } of e.test ?? []) {
      const text = TEST_TEXT.get(file);
      if (!existsSync(join(ROOT, file))) out.push(`no test file ${file}`);
      else if (text === undefined) out.push(`not a listed test file ${file}`);
      else if (!text.includes(name)) out.push(`no test "${name}" in ${file}`);
    }
    for (const file of e.code ?? [])
      if (!existsSync(join(ROOT, file))) out.push(`no code file ${file}`);
  }
  return out;
}

function read(): Entry[] {
  if (!existsSync(MAP)) return [];
  const map: { items: Entry[] } = JSON.parse(readFileSync(MAP, 'utf8'));
  return map.items;
}

it('names every item with tests and code that exist', () => {
  expect(findings(read())).toEqual([]);
});

it('reports a missing item and a test file that does not exist', () => {
  const [first, ...rest] = read();
  expect(first?.item).toBe('J141');
  expect(findings(rest)).toContain('J141: not named exactly once');
  expect(
    findings([
      { ...first, test: [{ file: 'backend/src/no-such.spec.ts', name: 'x' }] },
      ...rest,
    ]),
  ).toContain('no test file backend/src/no-such.spec.ts');
});

it('reports a file that is not one of the listed test files as a test', () => {
  const [first, ...rest] = read();
  const file = `${CONDUCT}/conduct-purpose-grant.service.ts`;
  expect(
    findings([{ ...first, test: [{ file, name: 'issue' }] }, ...rest]),
  ).toContain(`not a listed test file ${file}`);
});
