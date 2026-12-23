import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** The wave's criteria-to-test map names every item and only real tests. */
const repo = join(__dirname, '..', '..', '..');
const mapPath = join(repo, 'docs/evidence/b86-wave-n-criteria-map.json');
const ITEMS = ['J165'];

interface NamedTest {
  file: string;
  name: string;
}

interface Entry {
  item: string;
  clause: string;
  criterion: string;
  test: NamedTest[];
  code: string[];
  missing: string[];
}

function findings(entries: readonly Entry[]): string[] {
  return [
    ...ITEMS.filter(
      (item) => !entries.some((entry) => entry.item === item),
    ).map((item) => `${item}: not in the map`),
    ...entries.flatMap((entry) => [
      ...(entry.clause && entry.criterion
        ? []
        : [`${entry.item}: no clause or criterion`]),
      ...(entry.test.length > 0 ? [] : [`${entry.item}: names no test`]),
      ...entry.test.flatMap((named) => {
        const file = join(repo, named.file);
        if (!existsSync(file)) return [`${entry.item}: no file ${named.file}`];
        return readFileSync(file, 'utf8').includes(named.name)
          ? []
          : [`${entry.item}: no test "${named.name}" in ${named.file}`];
      }),
      ...entry.code
        .filter((file) => !existsSync(join(repo, file)))
        .map((file) => `${entry.item}: no code file ${file}`),
    ]),
  ];
}

describe('wave n criteria map', () => {
  it('names every item of the wave with existing tests and code', () => {
    expect(existsSync(mapPath)).toBe(true);
    const entries: Entry[] = JSON.parse(
      readFileSync(mapPath, 'utf8'),
    ) as Entry[];
    expect(findings(entries)).toEqual([]);
  });

  it('would report a missing item, a missing test file and a missing test name', () => {
    const planted: Entry = {
      item: 'J000',
      clause: 'c',
      criterion: 'c',
      test: [
        { file: 'backend/src/not-there.spec.ts', name: 'x' },
        {
          file: 'backend/src/wiring/wave-n.wiring.module.spec.ts',
          name: 'no such test name',
        },
      ],
      code: ['backend/src/not-there.ts'],
      missing: [],
    };
    expect(findings([planted])).toEqual([
      'J165: not in the map',
      'J000: no file backend/src/not-there.spec.ts',
      'J000: no test "no such test name" in backend/src/wiring/wave-n.wiring.module.spec.ts',
      'J000: no code file backend/src/not-there.ts',
    ]);
  });
});
