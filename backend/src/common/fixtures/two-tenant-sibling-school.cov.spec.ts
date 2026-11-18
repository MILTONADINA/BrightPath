import {
  buildTwoTenantSiblingSchoolRows,
  rowMatchesWhere,
  SCHOOL_1,
  TENANT_A,
  TENANT_B,
} from './two-tenant-sibling-school.fixture';

describe('two-tenant sibling-school fixture evaluator coverage gaps', () => {
  const rows = buildTwoTenantSiblingSchoolRows();
  const row = rows.find((r) => (r as unknown as Record<string, unknown>).tenant_id === TENANT_A) ?? rows[0];
  const key = Object.keys(row)[0];
  const value = (row as unknown as Record<string, unknown>)[key];

  it('ignores undefined filters and evaluates equals wrappers', () => {
    expect(rowMatchesWhere(row, { [key]: undefined })).toBe(true);
    expect(rowMatchesWhere(row, { [key]: { equals: value } })).toBe(true);
    expect(rowMatchesWhere(row, { [key]: { equals: 'nope' } })).toBe(false);
  });

  it('evaluates AND given as an array or a single object', () => {
    expect(rowMatchesWhere(row, { AND: [{ [key]: value }] })).toBe(true);
    expect(rowMatchesWhere(row, { AND: { [key]: value } })).toBe(true);
    expect(rowMatchesWhere(row, { AND: [{ [key]: 'nope' }] })).toBe(false);
    expect(rowMatchesWhere(row, { AND: ['not-an-object'] })).toBe(false);
  });

  it('refuses filters it cannot evaluate rather than guessing', () => {
    expect(() => rowMatchesWhere(row, { OR: [] })).toThrow('OR/NOT');
    expect(() => rowMatchesWhere(row, { NOT: {} })).toThrow('OR/NOT');
    expect(() => rowMatchesWhere(row, { missing_col: 'x' })).toThrow('unknown field missing_col');
    expect(() => rowMatchesWhere(row, { [key]: { in: [value] } })).toThrow('only equality');
    expect(() => rowMatchesWhere(row, { [key]: { equals: 1, other: 2 } })).toThrow('only equality');
    expect(() => rowMatchesWhere(row, { [key]: null })).toThrow('only equality');
  });

  it('keeps the two tenants distinct', () => {
    expect(TENANT_A).not.toBe(TENANT_B);
    expect(SCHOOL_1).toBeTruthy();
  });
});
