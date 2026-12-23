/**
 * The wave m criteria map names every item, and every test and code file it
 * names exists. The map lives outside backend/, so this runs on the host.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '..', '..', '..');
const MAP = join(ROOT, 'docs', 'evidence', 'b86-wave-m-criteria-map.json');
const ITEMS = ['J141', 'J142'];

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
    for (const { file, name } of e.test ?? [])
      if (!existsSync(join(ROOT, file))) out.push(`no test file ${file}`);
      else if (!readFileSync(join(ROOT, file), 'utf8').includes(name))
        out.push(`no test "${name}" in ${file}`);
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
