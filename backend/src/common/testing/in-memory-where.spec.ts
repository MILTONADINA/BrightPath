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
