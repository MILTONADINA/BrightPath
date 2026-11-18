import {
  payrollCursorArgs,
  payrollPkCursor,
  readAllPayrollRows,
} from './payroll-complete-read.helper';

describe('readAllPayrollRows', () => {
  const rows = Array.from({ length: 7 }, (_, i) => ({ id: `r${i}` }));
  const fetch = (take: number, cursor: unknown) => {
    const start = cursor
      ? rows.findIndex((r) => r.id === (cursor as { id: string }).id) + 1
      : 0;
    return Promise.resolve(rows.slice(start, start + take));
  };

  it('follows the cursor across several pages and drops nothing', async () => {
    const takes: number[] = [];
    const all = await readAllPayrollRows(
      'test',
      (take, c) => {
        takes.push(take);
        return fetch(take, c);
      },
      (r) => ({ id: r.id }),
      { pageSize: 3, ceiling: 100 },
    );
    expect(all).toEqual(rows);
    expect(takes).toEqual([3, 3, 3]);
  });

  it('throws instead of truncating past the ceiling', async () => {
    await expect(
      readAllPayrollRows('test', fetch, (r) => ({ id: r.id }), {
        pageSize: 3,
        ceiling: 5,
      }),
    ).rejects.toThrow(/Cannot read test completely/);
  });

  it('builds cursor args and compound primary-key cursors', () => {
    expect(payrollCursorArgs(null)).toEqual({});
    expect(payrollCursorArgs({ id: 'x' })).toEqual({
      cursor: { id: 'x' },
      skip: 1,
    });
    expect(payrollPkCursor(['a', 'b'])({ a: 1, b: 2, c: 3 })).toEqual({
      a_b: { a: 1, b: 2 },
    });
  });
});
