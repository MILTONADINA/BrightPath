import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { TERM_REFERENCES } from './academic-term-references.helper';

// BM-230: a column that can hold a term id and is missing here would let a
// publication retire a term its rows still use.
it('lists every column of the schema that can hold a school term id', () => {
  const schema = readFileSync(
    join(__dirname, '../../prisma/schema.prisma'),
    'utf8',
  );
  const found: string[] = [];
  for (const [, model, body] of schema.matchAll(/^model (\w+) \{(.*?)^\}/gms)) {
    const columns = new Set<string>();
    for (const line of body.split('\n')) {
      const [name = '', type = ''] = line.trim().split(/\s+/);
      if (/^(\w+_)?(term|period)_id$/.test(name) && type.startsWith('String'))
        columns.add(name);
      if (type.replace('?', '') === 'terms') {
        const field = /fields: \[(\w+)/.exec(line);
        if (field) columns.add(field[1]);
      }
    }
    columns.forEach((column) => found.push(`${model}.${column}`));
  }
  expect(
    TERM_REFERENCES.map(([model, column]) => `${model}.${column}`).sort(),
  ).toEqual(found.sort());
});
