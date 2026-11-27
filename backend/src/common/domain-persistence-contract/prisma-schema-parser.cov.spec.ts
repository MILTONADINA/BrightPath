import { parsePrismaModels } from './prisma-schema-parser.helper';

describe('parsePrismaModels coverage gaps', () => {
  it('ignores a unique attribute without a field list or with an unterminated one', () => {
    const [m] = parsePrismaModels(
      [
        'model A {',
        '  id String @id',
        '  @@unique(name)',
        '  @@id([id',
        '}',
      ].join('\n'),
    );
    expect(m.uniques.filter((u) => u.length === 0)).toHaveLength(2);
  });

  it('skips lines that are not field declarations', () => {
    const [m] = parsePrismaModels(
      ['model B {', '  id String @id', '  !!! junk', '  name String', '}'].join(
        '\n',
      ),
    );
    expect(m.columns.map((c) => c.field)).toEqual(['id', 'name']);
  });
});
