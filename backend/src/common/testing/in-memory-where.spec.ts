import { matches } from './in-memory-where';

/** The fake must agree with Prisma/SQL on the cases a school-scope spec relies on. */
describe('in-memory-where fidelity', () => {
  it('treats an undefined filter value as no filter (Prisma drops it)', () => {
    expect(matches({ id: 'a', status: 'x' }, { status: undefined })).toBe(true);
    expect(matches({ id: 'a' }, { id: 'a', status: undefined })).toBe(true);
  });

  it('reads a column missing from the row as NULL', () => {
    expect(matches({ id: 'a' }, { deleted_at: null })).toBe(true);
    expect(
      matches({ id: 'a', deleted_at: new Date() }, { deleted_at: null }),
    ).toBe(false);
  });

  it('applies the same NULL reading inside a to-one relation', () => {
    const row = { students: { tenant_id: 't' } };
    expect(
      matches(row, { students: { is: { tenant_id: 't', deleted_at: null } } }),
    ).toBe(true);
  });

  it('never satisfies `not: value` for a NULL column (SQL <>)', () => {
    expect(matches({ status: null }, { status: { not: 'withdrawn' } })).toBe(
      false,
    );
    expect(matches({}, { status: { not: 'withdrawn' } })).toBe(false);
    expect(
      matches({ status: 'enrolled' }, { status: { not: 'withdrawn' } }),
    ).toBe(true);
    expect(
      matches({ status: 'withdrawn' }, { status: { not: 'withdrawn' } }),
    ).toBe(false);
  });

  it('models `not: null` as IS NOT NULL', () => {
    expect(matches({ status: 'x' }, { status: { not: null } })).toBe(true);
    expect(matches({ status: null }, { status: { not: null } })).toBe(false);
  });

  it('throws on a nested `not` it does not model', () => {
    expect(() =>
      matches({ status: 'x' }, { status: { not: { in: ['x'] } } }),
    ).toThrow('Unsupported nested not');
  });
});

describe('in-memory-where supported operators (direct)', () => {
  it('`in` matches membership and never matches an empty list', () => {
    expect(matches({ id: 'a' }, { id: { in: ['a', 'b'] } })).toBe(true);
    expect(matches({ id: 'c' }, { id: { in: ['a', 'b'] } })).toBe(false);
    expect(matches({ id: 'a' }, { id: { in: [] } })).toBe(false);
  });

  it('`gte` compares dates', () => {
    const row = { at: new Date('2026-02-01') };
    expect(matches(row, { at: { gte: new Date('2026-01-01') } })).toBe(true);
    expect(matches(row, { at: { gte: new Date('2026-03-01') } })).toBe(false);
  });

  it('`some` needs one matching element of a to-many relation', () => {
    const row = { links: [{ student_id: 's1' }, { student_id: 's2' }] };
    expect(matches(row, { links: { some: { student_id: 's2' } } })).toBe(true);
    expect(matches(row, { links: { some: { student_id: 's3' } } })).toBe(false);
    expect(matches({ links: [] }, { links: { some: {} } })).toBe(false);
    expect(matches({}, { links: { some: {} } })).toBe(false);
  });

  it('`is` needs a present to-one relation that matches', () => {
    const row = { students: { tenant_id: 't' } };
    expect(matches(row, { students: { is: { tenant_id: 't' } } })).toBe(true);
    expect(matches(row, { students: { is: { tenant_id: 'u' } } })).toBe(false);
    expect(matches({ students: null }, { students: { is: {} } })).toBe(false);
  });

  it('`AND` needs every clause, `OR` needs one', () => {
    const row = { a: 1, b: 2 };
    expect(matches(row, { AND: [{ a: 1 }, { b: 2 }] })).toBe(true);
    expect(matches(row, { AND: [{ a: 1 }, { b: 3 }] })).toBe(false);
    expect(matches(row, { OR: [{ a: 9 }, { b: 2 }] })).toBe(true);
    expect(matches(row, { OR: [{ a: 9 }, { b: 3 }] })).toBe(false);
  });

  it('a nested relation object without an operator recurses', () => {
    expect(
      matches(
        { classes: { organization_id: 'o' } },
        { classes: { organization_id: 'o' } },
      ),
    ).toBe(true);
    expect(matches({}, { classes: { organization_id: 'o' } })).toBe(false);
  });

  it('refuses mixed operator and column keys', () => {
    expect(() => matches({ a: 1 }, { a: { in: [1], x: 1 } })).toThrow(
      'Unsupported mixed operators',
    );
  });
});

describe('in-memory-where unmodelled operators throw (never silently false)', () => {
  it.each([
    ['contains', { name: { contains: 'a' } }],
    ['lt', { n: { lt: 3 } }],
    ['lte', { n: { lte: 3 } }],
    ['gt', { n: { gt: 3 } }],
    ['notIn', { id: { notIn: ['a'] } }],
    ['none', { links: { none: {} } }],
    ['every', { links: { every: {} } }],
    ['startsWith', { name: { startsWith: 'a' } }],
    ['equals', { id: { equals: 'a' } }],
    ['NOT', { NOT: { id: 'a' } }],
  ])('%s', (name, where) => {
    expect(() =>
      matches({ id: 'a', name: 'abc', n: 1, links: [] }, where),
    ).toThrow(`Unsupported operator ${name}`);
  });
});

describe('in-memory-where undefined operator values are not filters', () => {
  it('`{ in: undefined }` matches every row', () => {
    expect(matches({ id: 'a' }, { id: { in: undefined } })).toBe(true);
  });

  it('`{ not: undefined }` matches every row, including NULL', () => {
    expect(matches({ id: 'a' }, { id: { not: undefined } })).toBe(true);
    expect(matches({}, { id: { not: undefined } })).toBe(true);
  });

  it('`{ gte: undefined }`, `{ is: undefined }`, `{ some: undefined }` are no filter', () => {
    expect(matches({}, { at: { gte: undefined } })).toBe(true);
    expect(matches({}, { rel: { is: undefined } })).toBe(true);
    expect(matches({}, { rel: { some: undefined } })).toBe(true);
  });

  it('a defined operator beside an undefined one still filters', () => {
    expect(matches({ id: 'a' }, { id: { in: ['b'], not: undefined } })).toBe(
      false,
    );
  });
});
